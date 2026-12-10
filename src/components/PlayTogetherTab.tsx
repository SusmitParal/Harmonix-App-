import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Crown,
  ListMusic,
  Loader2,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  Share2,
  SkipForward,
  Users,
  Volume2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { audioEngine } from '../services/audioEngine';
import { resolveHiddenCuratedCode } from '../services/curatedPlaylists';
import { searchTracks } from '../services/musicApiService';
import { Track } from '../types/music';
import { getOrCreateGuestUid, PlayTogetherLobby } from './PlayTogetherLobby';
import { PlayTogetherModal } from './PlayTogetherModal';
import { SongActionMenu } from './SongActionMenu';

interface RoomListener {
  uid: string;
  name: string;
  isHost: boolean;
  joinedAt: number;
}

interface RoomStatePayload {
  roomId: string;
  hostId: string;
  currentSong: Track | null;
  queue: Track[];
  status: 'playing' | 'paused' | 'stopped';
  currentTime: number;
  actionTimestamp: number;
  listeners: RoomListener[];
  updatedAt: number;
}

export const PlayTogetherTab: React.FC = () => {
  const {
    activeRoomId,
    setActiveRoomId,
    setView,
    setCurrentTrackMetadata,
    syncExternalPlayState,
    showToast,
  } = usePlayer();

  const uid = useMemo(() => getOrCreateGuestUid(), []);
  const [roomState, setRoomState] = useState<RoomStatePayload | null>(null);
  const [roomTab, setRoomTab] = useState<'lounge' | 'add' | 'listeners'>('lounge');
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  // Add Songs search state (supports hidden curated codes seamlessly)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [languageFilter, setLanguageFilter] = useState<'all' | 'hindi' | 'english'>('all');
  const [curatedUnlocked, setCuratedUnlocked] = useState(false);

  const lastLoadedSongIdRef = useRef<string | null>(null);
  const lastPreloadedQueueHeadRef = useRef<string | null>(null);

  const postRoomAction = useCallback(
    async (patch: Partial<RoomStatePayload>) => {
      if (!activeRoomId) return;
      try {
        const res = await fetch(`/api/rooms/${encodeURIComponent(activeRoomId)}/action`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uid,
            ...patch,
            actionTimestamp: Date.now(),
          }),
        });
        if (res.ok) {
          const updated = (await res.json()) as RoomStatePayload;
          setRoomState(updated);
        }
      } catch {
        // ignore network transient
      }
    },
    [activeRoomId, uid]
  );

  // Join room & subscribe to SSE real-time stream
  useEffect(() => {
    if (!activeRoomId) {
      setRoomState(null);
      return;
    }

    const roomId = activeRoomId;
    const listenerName = `Listener ${uid.slice(-4).toUpperCase()}`;

    fetch(`/api/rooms/${encodeURIComponent(roomId)}/join`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, name: listenerName }),
    }).catch(() => {});

    const es = new EventSource(`/api/rooms/${encodeURIComponent(roomId)}/events`);
    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data) as RoomStatePayload;
        setRoomState(data);
      } catch {
        // ignore malformed packet
      }
    };

    // Heartbeat fallback for iframe proxies
    const poll = setInterval(async () => {
      try {
        const r = await fetch(`/api/rooms/${encodeURIComponent(roomId)}`);
        if (r.ok) {
          const data = (await r.json()) as RoomStatePayload;
          setRoomState(data);
        }
      } catch {
        // ignore
      }
    }, 6000);

    return () => {
      clearInterval(poll);
      es.close();
      fetch(`/api/rooms/${encodeURIComponent(roomId)}/leave`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid }),
      }).catch(() => {});
    };
  }, [activeRoomId, uid]);

  // Preload upcoming sequential queue[0] into 2-Track Transient Resilience Buffer
  useEffect(() => {
    const nextInRoom = roomState?.queue?.[0];
    if (nextInRoom && nextInRoom.id !== lastPreloadedQueueHeadRef.current) {
      lastPreloadedQueueHeadRef.current = nextInRoom.id;
      audioEngine.preloadNextTrack(nextInRoom);
    }
  }, [roomState?.queue]);

  // Drift Compensation & Master <audio> Element Synchronization
  useEffect(() => {
    if (!roomState || !roomState.currentSong) return;

    const el = audioEngine.getMasterElement();
    if (!el) return;

    const song = roomState.currentSong;
    const isPlayingState = roomState.status === 'playing';
    const elapsedSinceActionSec = isPlayingState
      ? Math.max(0, (Date.now() - (roomState.actionTimestamp || Date.now())) / 1000)
      : 0;
    const expectedTime = Math.max(0, (roomState.currentTime || 0) + elapsedSinceActionSec);

    const syncPlayback = async () => {
      if (lastLoadedSongIdRef.current !== song.id) {
        lastLoadedSongIdRef.current = song.id;
        setCurrentTrackMetadata(song);
        try {
          await audioEngine.ensureAudioContext();
          const url = await audioEngine.resolvePlayableUrl(song);
          el.src = url;
          el.currentTime = expectedTime;
          if (isPlayingState) {
            await el.play().catch(() => {});
          } else {
            el.pause();
          }
        } catch {
          // fallback handled cleanly
        }
      } else {
        const drift = Math.abs(el.currentTime - expectedTime);
        const threshold = isPlayingState ? 1.8 : 1.5;
        if (drift > threshold && Number.isFinite(expectedTime)) {
          el.currentTime = expectedTime;
        }
        if (isPlayingState && el.paused) {
          audioEngine.ensureAudioContext().then(() => el.play().catch(() => {}));
        } else if (!isPlayingState && !el.paused) {
          el.pause();
        }
      }

      syncExternalPlayState(isPlayingState, song, expectedTime);
    };

    syncPlayback();
  }, [roomState, setCurrentTrackMetadata, syncExternalPlayState]);

  // Debounced Search inside Add Songs tab (silently supports TRIP100 / PARTY100)
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setCuratedUnlocked(false);
      setIsSearching(false);
      return;
    }

    const hidden = resolveHiddenCuratedCode(trimmed);
    if (hidden) {
      setCuratedUnlocked(true);
      setSearchResults(hidden.tracks);
      setIsSearching(false);
      return;
    }

    setCuratedUnlocked(false);
    setLanguageFilter('all');
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const hits = await searchTracks(trimmed);
        setSearchResults(hits);
      } finally {
        setIsSearching(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const isHost = roomState?.hostId === uid || !roomState?.hostId;
  const activeSong = roomState?.currentSong || null;
  const roomQueue = roomState?.queue || [];
  const listeners = useMemo(() => {
    const list = roomState?.listeners || [];
    return [...list].sort((a, b) => {
      if (a.isHost && !b.isHost) return -1;
      if (!a.isHost && b.isHost) return 1;
      return a.joinedAt - b.joinedAt;
    });
  }, [roomState?.listeners]);

  if (!activeRoomId) {
    return <PlayTogetherLobby />;
  }

  const filteredAddSongs = curatedUnlocked
    ? searchResults.filter((t) => languageFilter === 'all' || t.language === languageFilter)
    : searchResults;

  const handleTogglePlayPause = async () => {
    if (!activeSong && roomQueue.length === 0) {
      showToast('Queue a track first from Add Songs');
      setRoomTab('add');
      return;
    }
    const el = audioEngine.getMasterElement();
    const curSec = el ? el.currentTime : roomState?.currentTime || 0;

    if (!activeSong && roomQueue.length > 0) {
      const [first, ...rest] = roomQueue;
      await postRoomAction({
        currentSong: first,
        queue: rest,
        status: 'playing',
        currentTime: 0,
      });
      return;
    }

    await postRoomAction({
      status: roomState?.status === 'playing' ? 'paused' : 'playing',
      currentTime: curSec,
    });
  };

  // Strict Sequential Queue Advance (zero shuffle)
  const handleSkipSequential = async () => {
    if (roomQueue.length === 0) {
      showToast('Room queue is empty');
      return;
    }
    const [nextUp, ...restQueue] = roomQueue;
    await postRoomAction({
      currentSong: nextUp,
      queue: restQueue,
      status: 'playing',
      currentTime: 0,
    });
  };

  const handleQueueTrack = async (track: Track) => {
    if (!activeSong) {
      await postRoomAction({
        currentSong: track,
        queue: roomQueue,
        status: 'playing',
        currentTime: 0,
      });
      showToast(`Playing "${track.title}" in Room`);
      return;
    }
    await postRoomAction({
      queue: [...roomQueue, track],
    });
    showToast(`Queued "${track.title}"`);
  };

  const handleQueueAll = async () => {
    if (filteredAddSongs.length === 0) return;
    if (!activeSong) {
      const [first, ...rest] = filteredAddSongs;
      await postRoomAction({
        currentSong: first,
        queue: [...roomQueue, ...rest],
        status: 'playing',
        currentTime: 0,
      });
      showToast(`Playing "${first.title}" + queued ${rest.length} tracks`);
    } else {
      await postRoomAction({
        queue: [...roomQueue, ...filteredAddSongs],
      });
      showToast(`Queued all ${filteredAddSongs.length} tracks`);
    }
  };

  // Seamless Room-Exit Audio Bridge: leaves room view WITHOUT interrupting master <audio> playback
  const handleSeamlessExit = () => {
    setActiveRoomId(null);
    setView('home');
    showToast('Left room — playback continues seamlessly');
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-[#E0F7F9] dark:bg-[#0f0518] text-[#004D40] dark:text-white pb-16">
      {/* Dark radial glows matching PlayTogetherTab dual palette */}
      <div className="hidden dark:block pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#4a044e]/45 blur-[120px]" />
      <div className="hidden dark:block pointer-events-none absolute bottom-0 -left-24 w-96 h-96 rounded-full bg-[#0e7490]/35 blur-[120px]" />

      <div className="relative z-10 max-w-3xl mx-auto px-4 pt-4 space-y-5">
        {/* Room Top Header */}
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={handleSeamlessExit}
            className="min-h-[42px] px-3 rounded-xl flex items-center gap-2 text-xs font-bold bg-white/75 dark:bg-white/10 border border-[#B2EBF2] dark:border-white/15 hover:opacity-90"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Exit Room</span>
          </button>

          <div className="text-center">
            <div className="flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-[#00897B] dark:text-[#22d3ee]">
              <Radio className="w-3 h-3 animate-pulse" />
              <span>LIVE ROOM · {activeRoomId}</span>
            </div>
            <p className="text-[11px] opacity-65 font-mono">
              {listeners.length || 1} Listening Together
            </p>
          </div>

          <button
            onClick={() => setIsInviteOpen(true)}
            className="min-h-[42px] px-3.5 rounded-xl flex items-center gap-1.5 text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] shadow-md active:scale-95 transition-transform"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Invite</span>
          </button>
        </div>

        {/* 3-Tab Lounge Switcher */}
        <div className="grid grid-cols-3 p-1 rounded-2xl border bg-white/70 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 backdrop-blur-md">
          <button
            onClick={() => setRoomTab('lounge')}
            className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
              roomTab === 'lounge'
                ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white shadow-md'
                : 'opacity-70 hover:opacity-100'
            }`}
          >
            Play Together
          </button>
          <button
            onClick={() => setRoomTab('add')}
            className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
              roomTab === 'add'
                ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white shadow-md'
                : 'opacity-70 hover:opacity-100'
            }`}
          >
            Add Songs
          </button>
          <button
            onClick={() => setRoomTab('listeners')}
            className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
              roomTab === 'listeners'
                ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white shadow-md'
                : 'opacity-70 hover:opacity-100'
            }`}
          >
            Listeners ({listeners.length || 1})
          </button>
        </div>

        {/* TAB 1: LOUNGE & SEQUENTIAL QUEUE */}
        {roomTab === 'lounge' && (
          <div className="space-y-5">
            {/* Active Deck */}
            <div className="rounded-3xl p-5 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 backdrop-blur-xl shadow-xl">
              {activeSong ? (
                <div className="flex flex-col sm:flex-row items-center gap-5">
                  <img
                    src={activeSong.artwork}
                    alt={activeSong.title}
                    referrerPolicy="no-referrer"
                    className="w-36 h-36 rounded-2xl object-cover shadow-xl border border-[#B2EBF2] dark:border-white/15 shrink-0"
                  />
                  <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#26c6da]/15 dark:bg-[#d946ef]/20 text-[#00796B] dark:text-[#d946ef]">
                      <Volume2 className="w-3 h-3" />
                      <span>{roomState?.status === 'playing' ? 'Synchronized Playing' : 'Paused'}</span>
                    </span>
                    <h2 className="text-xl font-extrabold truncate">{activeSong.title}</h2>
                    <p className="text-xs opacity-70 truncate">{activeSong.artist}</p>

                    <div className="flex items-center justify-center sm:justify-start gap-3 pt-2">
                      <button
                        onClick={handleTogglePlayPause}
                        className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white text-xs font-bold flex items-center gap-2 shadow-lg active:scale-95 transition-transform"
                      >
                        {roomState?.status === 'playing' ? (
                          <>
                            <Pause className="w-4 h-4 fill-white" />
                            <span>Pause Room</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4 fill-white" />
                            <span>Play Together</span>
                          </>
                        )}
                      </button>

                      <button
                        onClick={handleSkipSequential}
                        disabled={roomQueue.length === 0}
                        className="px-4 py-2.5 rounded-xl border border-[#B2EBF2] dark:border-white/15 bg-white/60 dark:bg-white/10 text-xs font-bold flex items-center gap-1.5 disabled:opacity-40"
                      >
                        <SkipForward className="w-4 h-4" />
                        <span>Next Track</span>
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center space-y-3">
                  <ListMusic className="w-10 h-10 mx-auto opacity-45" />
                  <div>
                    <h3 className="text-sm font-bold">Room Stage is Ready</h3>
                    <p className="text-xs opacity-70 mt-1">
                      Switch to &ldquo;Add Songs&rdquo; to start a synchronized session.
                    </p>
                  </div>
                  <button
                    onClick={() => setRoomTab('add')}
                    className="px-4 py-2 rounded-xl bg-[#26c6da] dark:bg-[#d946ef] text-white text-xs font-bold"
                  >
                    Add Songs
                  </button>
                </div>
              )}
            </div>

            {/* Sequential Upcoming Queue (no shuffle) */}
            <div className="rounded-3xl p-4 border bg-white/70 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider opacity-75">
                  Up Next · Sequential Queue ({roomQueue.length})
                </h3>
                {isHost && roomQueue.length > 0 && (
                  <button
                    onClick={() => postRoomAction({ queue: [] })}
                    className="text-[11px] font-semibold text-rose-500 hover:underline"
                  >
                    Clear Queue
                  </button>
                )}
              </div>

              {roomQueue.length === 0 ? (
                <p className="text-xs opacity-60 py-4 text-center">No upcoming tracks in room queue.</p>
              ) : (
                <div className="divide-y divide-[#B2EBF2]/50 dark:divide-white/10 max-h-72 overflow-y-auto">
                  {roomQueue.map((track, idx) => (
                    <div key={`${track.id}_${idx}`} className="py-2.5 flex items-center gap-3">
                      <span className="text-xs font-mono opacity-55 w-5 text-center">{idx + 1}</span>
                      <img
                        src={track.artwork}
                        alt={track.title}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold truncate">{track.title}</h4>
                        <p className="text-[11px] opacity-65 truncate">{track.artist}</p>
                      </div>
                      <SongActionMenu track={track} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ADD SONGS (WITH CURATED CODE + BULK QUEUE) */}
        {roomTab === 'add' && (
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-50" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search full-length songs or artists to queue..."
                className="w-full pl-10 pr-4 py-3 rounded-2xl text-sm border bg-white/80 dark:bg-white/5 border-[#B2EBF2] dark:border-white/15 focus:outline-none focus:border-[#26c6da] dark:focus:border-[#d946ef]"
              />
            </div>

            {/* Hindi/English filter pills appear smoothly when curated collection unlocked */}
            {curatedUnlocked && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {(['all', 'hindi', 'english'] as const).map((lang) => (
                    <button
                      key={lang}
                      onClick={() => setLanguageFilter(lang)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize border transition-all ${
                        languageFilter === lang
                          ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white border-transparent'
                          : 'bg-white/60 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>

                <button
                  onClick={handleQueueAll}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] flex items-center gap-1.5 shadow"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Queue All ({filteredAddSongs.length})</span>
                </button>
              </div>
            )}

            {isSearching && (
              <div className="py-10 flex flex-col items-center gap-2 opacity-70">
                <Loader2 className="w-6 h-6 animate-spin text-[#26c6da] dark:text-[#d946ef]" />
                <span className="text-xs">Searching catalog...</span>
              </div>
            )}

            {!isSearching && filteredAddSongs.length > 0 && (
              <div className="rounded-3xl p-3 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 divide-y divide-[#B2EBF2]/50 dark:divide-white/10">
                {!curatedUnlocked && (
                  <div className="pb-2 mb-1 flex justify-end">
                    <button
                      onClick={handleQueueAll}
                      className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-[#26c6da]/15 dark:bg-[#d946ef]/20 text-[#00796B] dark:text-[#d946ef]"
                    >
                      + Queue All ({filteredAddSongs.length})
                    </button>
                  </div>
                )}

                {filteredAddSongs.map((track) => (
                  <div key={track.id} className="py-2.5 px-1 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <img
                        src={track.artwork}
                        alt={track.title}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold truncate">{track.title}</h4>
                        <p className="text-[11px] opacity-65 truncate">{track.artist}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => handleQueueTrack(track)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#26c6da] dark:bg-[#d946ef] text-white active:scale-95 transition-transform"
                      >
                        Queue
                      </button>
                      <SongActionMenu track={track} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: LISTENERS (SORTED HOST FIRST) */}
        {roomTab === 'listeners' && (
          <div className="rounded-3xl p-4 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider opacity-75">
              <Users className="w-4 h-4" />
              <span>Active Room Listeners</span>
            </div>

            <div className="divide-y divide-[#B2EBF2]/50 dark:divide-white/10">
              {(listeners.length > 0
                ? listeners
                : [{ uid, name: `Listener ${uid.slice(-4).toUpperCase()}`, isHost, joinedAt: Date.now() }]
              ).map((member) => (
                <div key={member.uid} className="py-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white font-bold text-xs flex items-center justify-center">
                      {member.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-xs font-bold flex items-center gap-1.5">
                        <span>{member.name}</span>
                        {member.uid === uid && (
                          <span className="text-[10px] font-mono opacity-60">(You)</span>
                        )}
                      </p>
                      <p className="text-[11px] opacity-60 font-mono">{member.uid}</p>
                    </div>
                  </div>

                  {member.isHost && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#E5C16C]/25 text-[#8D6E00] dark:text-[#E5C16C] border border-[#E5C16C]/40">
                      <Crown className="w-3 h-3" />
                      <span>HOST</span>
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <PlayTogetherModal
        isOpen={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
        roomId={activeRoomId}
      />
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { Scanner } from '@yudiel/react-qr-scanner';
import { QRCodeSVG } from 'qrcode.react';
import {
  Activity,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Disc3,
  Loader2,
  Pause,
  Play,
  QrCode,
  Radio,
  Search,
  Share2,
  Smartphone,
  Speaker,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { musicApiService } from '../services/musicApiService';
import { PartySyncSnapshot, partySyncService } from '../services/partySyncService';
import { Track } from '../types/music';

export const PartySyncModal: React.FC = () => {
  const {
    isPartySyncOpen,
    setIsPartySyncOpen,
    initialPartyCode,
    currentTrack,
    queue,
    showToast,
    openPlayTogetherRoom,
    playTrack,
  } = usePlayer();

  const [snapshot, setSnapshot] = useState<PartySyncSnapshot>(() => partySyncService.getSnapshot());
  const [activeTab, setActiveTab] = useState<'host' | 'join'>(() => (initialPartyCode ? 'join' : 'host'));
  const [joinCodeInput, setJoinCodeInput] = useState<string>(() => initialPartyCode || '');
  const [deviceName, setDeviceName] = useState<string>(() => partySyncService.getDeviceName());
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Host track selector state
  const [isTrackPickerOpen, setIsTrackPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    return partySyncService.subscribe((next) => {
      setSnapshot(next);
    });
  }, []);

  // Automatically create a Host room when opening the Host Party tab while not already in a room
  useEffect(() => {
    if (!isPartySyncOpen) return;
    if (snapshot.inRoom) {
      setActiveTab(snapshot.role === 'host' ? 'host' : 'join');
      return;
    }
    if (activeTab === 'host' && !initialPartyCode) {
      partySyncService.hostParty(currentTrack, true).catch(() => {});
    }
  }, [isPartySyncOpen, activeTab, snapshot.inRoom, snapshot.role, currentTrack, initialPartyCode]);

  const joinUrl = useMemo(() => {
    const code = snapshot.room?.code || '';
    if (!code) return '';
    return `${window.location.origin}/?party=${code}`;
  }, [snapshot.room?.code]);

  const handleCopyInvite = async () => {
    if (!snapshot.room?.code) return;
    try {
      await navigator.clipboard.writeText(joinUrl || snapshot.room.code);
      setCopiedCode(true);
      showToast(`Copied Party Code ${snapshot.room.code}`);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      showToast(`Room Code: ${snapshot.room.code}`);
    }
  };

  const handleJoinCode = async (rawCode: string) => {
    const val = (rawCode || '').trim();
    if (!val) return;

    partySyncService.setDeviceName(deviceName);

    // 1. Party Sync URL (?party=1234) or bare 4-digit code
    const partyParamMatch = val.match(/[?&]party=(\d{4})/);
    if (partyParamMatch?.[1]) {
      await partySyncService.joinParty(partyParamMatch[1]);
      return;
    }
    if (/^\d{4}$/.test(val)) {
      await partySyncService.joinParty(val);
      return;
    }

    // 2. Fallback: Play Together room link (?room=...)
    if (val.includes('room=')) {
      try {
        const parsed = new URL(val.startsWith('http') ? val : `${window.location.origin}/${val.replace(/^\/+/, '')}`);
        const roomId = parsed.searchParams.get('room');
        if (roomId) {
          setIsPartySyncOpen(false);
          openPlayTogetherRoom(roomId);
          return;
        }
      } catch {
        // ignore
      }
    }

    // 3. Fallback: Track deep link (?track=... or #track=...)
    if (val.includes('track=')) {
      const match = val.match(/track=([^&#]+)/);
      if (match?.[1]) {
        const trackId = decodeURIComponent(match[1]);
        const hits = await musicApiService.search(trackId);
        if (hits.length > 0) {
          setIsPartySyncOpen(false);
          playTrack(hits[0], hits);
          return;
        }
      }
    }

    showToast('Scan a valid 4-digit Party Sync QR or enter the 4-digit code');
  };

  const handleTrackSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const results = await musicApiService.search(searchQuery.trim());
      setSearchResults(results.slice(0, 12));
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSelectHostTrack = (track: Track) => {
    setIsTrackPickerOpen(false);
    partySyncService.selectTrack(track);
  };

  if (!isPartySyncOpen) return null;

  const room = snapshot.room;
  const isHost = snapshot.role === 'host';
  const pickerTracks = searchResults.length > 0 ? searchResults : queue.slice(0, 12);

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-5">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-md"
        onClick={() => setIsPartySyncOpen(false)}
      />

      <div className="relative z-10 w-full max-w-xl max-h-[92vh] flex flex-col rounded-3xl border shadow-2xl overflow-hidden bg-white/95 dark:bg-[#130620]/95 border-[#B2EBF2] dark:border-white/15 text-[#004D40] dark:text-white backdrop-blur-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#B2EBF2] dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] flex items-center justify-center text-white shadow-lg">
              <Speaker className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight">Party Sync</h2>
                {snapshot.inRoom && (
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                    Live • {room?.code}
                  </span>
                )}
              </div>
              <p className="text-[11px] opacity-70">Multi-Phone Loudspeaker • Zero-Buffer RAM Sync</p>
            </div>
          </div>

          <button
            onClick={() => setIsPartySyncOpen(false)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            aria-label="Minimize Party Sync"
            title="Minimize (keeps playback running)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Two Tabs: Host Party / Join Party */}
        <div className="px-5 pt-3 pb-2 shrink-0">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#E0F7F9]/80 dark:bg-black/40 border border-[#B2EBF2] dark:border-white/10">
            <button
              onClick={() => {
                setActiveTab('host');
                if (!snapshot.inRoom) {
                  partySyncService.setDeviceName(deviceName);
                  partySyncService.hostParty(currentTrack, true).catch(() => {});
                }
              }}
              className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                activeTab === 'host'
                  ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white shadow-md'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              <Radio className="w-4 h-4" />
              <span>Host Party</span>
            </button>

            <button
              onClick={() => setActiveTab('join')}
              className={`py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                activeTab === 'join'
                  ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white shadow-md'
                  : 'opacity-75 hover:opacity-100'
              }`}
            >
              <QrCode className="w-4 h-4" />
              <span>Join Party</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-4 no-scrollbar">
          {/* Error / Status Strip */}
          {snapshot.error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-700 dark:text-rose-200 text-xs font-semibold">
              {snapshot.error}
            </div>
          )}

          {/* Synchronized Start Countdown Banner */}
          {snapshot.scheduledStartInMs > 0 && (
            <div className="px-4 py-3 rounded-2xl bg-gradient-to-r from-[#26c6da]/20 to-[#00897B]/20 dark:from-[#d946ef]/25 dark:to-[#22d3ee]/25 border border-[#26c6da]/50 dark:border-[#d946ef]/50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Loader2 className="w-4 h-4 animate-spin text-[#00796B] dark:text-[#22d3ee]" />
                <span className="text-xs font-bold">Synchronized Drop Armed (NTP + 1500ms buffer)</span>
              </div>
              <span className="font-mono text-sm font-black text-[#00796B] dark:text-[#22d3ee]">
                {(snapshot.scheduledStartInMs / 1000).toFixed(1)}s
              </span>
            </div>
          )}

          {/* Party Mono Boost Active Banner */}
          {snapshot.inRoom && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#E0F7F9]/75 dark:bg-white/5 border border-[#B2EBF2] dark:border-white/10 text-[11px]">
              <div className="flex items-center gap-2 font-semibold">
                <Volume2 className="w-4 h-4 text-[#00897B] dark:text-[#d946ef]" />
                <span>Party Mono Boost Active</span>
                <span className="opacity-65 hidden sm:inline">• Stereo summed to clean Mono + Leveling</span>
              </div>
              <div className="flex items-center gap-2 font-mono">
                <span
                  className={`px-2 py-0.5 rounded-md font-bold ${
                    snapshot.driftCorrectionMode === 'locked'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {snapshot.driftCorrectionMode === 'locked'
                    ? `Drift ${snapshot.lastDriftMs >= 0 ? '+' : ''}${snapshot.lastDriftMs}ms`
                    : snapshot.driftCorrectionMode === 'nudge-fast'
                    ? `Nudge 1.015x (${snapshot.lastDriftMs}ms)`
                    : snapshot.driftCorrectionMode === 'nudge-slow'
                    ? `Nudge 0.985x (+${snapshot.lastDriftMs}ms)`
                    : `Seek Lock (${snapshot.lastDriftMs}ms)`}
                </span>
              </div>
            </div>
          )}

          {/* ================= HOST PARTY TAB ================= */}
          {activeTab === 'host' && (
            <div className="space-y-4">
              {!snapshot.inRoom ? (
                <div className="p-5 rounded-2xl border border-[#B2EBF2] dark:border-white/10 bg-[#E0F7F9]/50 dark:bg-white/5 text-center space-y-3">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#26c6da] dark:text-[#d946ef]" />
                  <p className="text-xs font-semibold">Generating 4-digit Party Sync room...</p>
                  <button
                    onClick={() => partySyncService.hostParty(currentTrack, true)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]"
                  >
                    Create Party Room
                  </button>
                </div>
              ) : !isHost ? (
                <div className="p-5 rounded-2xl border border-[#B2EBF2] dark:border-white/10 bg-[#E0F7F9]/50 dark:bg-white/5 text-center space-y-3">
                  <p className="text-xs font-semibold">
                    You are currently synced as a Speaker in Room <span className="font-mono font-bold">{room?.code}</span>.
                  </p>
                  <button
                    onClick={() => {
                      partySyncService.leaveParty(false);
                      partySyncService.hostParty(currentTrack, true);
                    }}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]"
                  >
                    Leave & Host a New Party
                  </button>
                </div>
              ) : (
                <>
                  {/* Room Code + Scannable QR Card */}
                  <div className="p-4 rounded-2xl border border-[#B2EBF2] dark:border-white/15 bg-[#E0F7F9]/60 dark:bg-black/35 flex flex-col sm:flex-row items-center gap-4">
                    <div className="bg-white p-3 rounded-2xl shadow-md shrink-0">
                      <QRCodeSVG value={joinUrl} size={132} level="M" />
                    </div>

                    <div className="flex-1 w-full text-center sm:text-left space-y-2.5">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-widest opacity-65">
                          4-Digit Party Code
                        </span>
                        <div className="flex items-center justify-center sm:justify-start gap-2 mt-1">
                          <span className="font-mono text-3xl font-black tracking-[0.28em] text-[#004D40] dark:text-white">
                            {room?.code}
                          </span>
                          <button
                            onClick={handleCopyInvite}
                            className="p-2 rounded-xl bg-white/80 dark:bg-white/10 border border-[#B2EBF2] dark:border-white/15 hover:scale-105 transition-transform"
                            title="Copy Invite URL"
                          >
                            {copiedCode ? (
                              <Check className="w-4 h-4 text-emerald-500" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      <p className="text-[11px] opacity-75 leading-relaxed">
                        Friends scan this QR or open Party Sync and enter <strong className="font-mono">{room?.code}</strong> on the same Wi-Fi/Hotspot.
                      </p>

                      {/* Optional Local Wi-Fi P2P Relay Toggle */}
                      <label className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-white/75 dark:bg-white/5 border border-[#B2EBF2] dark:border-white/10 cursor-pointer">
                        <span className="flex items-center gap-2 text-[11px] font-semibold text-left">
                          <Share2 className="w-3.5 h-3.5 text-[#00897B] dark:text-[#22d3ee] shrink-0" />
                          <span>Local Wi-Fi P2P Blob Relay</span>
                        </span>
                        <input
                          type="checkbox"
                          checked={Boolean(room?.relayMode)}
                          onChange={(e) => partySyncService.setRelayMode(e.target.checked)}
                          className="accent-[#00897B] dark:accent-[#d946ef] w-4 h-4"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Active Song & RAM Buffer Picker */}
                  <div className="p-3.5 rounded-2xl border border-[#B2EBF2] dark:border-white/15 bg-white/70 dark:bg-white/5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={room?.track?.artwork || currentTrack?.artwork}
                          alt={room?.track?.title || 'Track'}
                          className="w-12 h-12 rounded-xl object-cover bg-black/20 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">
                            {room?.track?.title || 'No song broadcast yet'}
                          </p>
                          <p className="text-[11px] opacity-70 truncate">
                            {room?.track?.artist || 'Choose a song below to pre-buffer on all phones'}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => setIsTrackPickerOpen((v) => !v)}
                        className="px-3 py-2 rounded-xl text-[11px] font-bold border border-[#26c6da]/40 dark:border-[#d946ef]/40 bg-[#26c6da]/10 dark:bg-[#d946ef]/15 shrink-0 hover:scale-[1.02] transition-transform"
                      >
                        {isTrackPickerOpen ? 'Hide Picker' : 'Change Song'}
                      </button>
                    </div>

                    {isTrackPickerOpen && (
                      <div className="pt-2 border-t border-[#B2EBF2] dark:border-white/10 space-y-2.5">
                        <form onSubmit={handleTrackSearch} className="flex gap-2">
                          <div className="relative flex-1">
                            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                            <input
                              type="text"
                              value={searchQuery}
                              onChange={(e) => setSearchQuery(e.target.value)}
                              placeholder="Search full songs (Alan Walker, Arijit, Taylor Swift...)"
                              className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-[#E0F7F9]/70 dark:bg-black/40 border border-[#B2EBF2] dark:border-white/15 focus:outline-none"
                            />
                          </div>
                          <button
                            type="submit"
                            className="px-3 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]"
                          >
                            {isSearching ? '...' : 'Find'}
                          </button>
                        </form>

                        <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                          {pickerTracks.map((t) => (
                            <button
                              key={t.id}
                              onClick={() => handleSelectHostTrack(t)}
                              className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#E0F7F9] dark:hover:bg-white/10 text-left transition-colors"
                            >
                              <img
                                src={t.artwork}
                                alt={t.title}
                                className="w-9 h-9 rounded-lg object-cover shrink-0"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold truncate">{t.title}</p>
                                <p className="text-[10px] opacity-65 truncate">{t.artist}</p>
                              </div>
                              <Disc3 className="w-4 h-4 opacity-50 shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Connected Devices List (Ping + RAM Pre-Buffer Bar + Ready Status) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider opacity-75">
                      <span>Connected Speakers ({room?.peers.length || 0})</span>
                      <span className="font-mono">
                        Lead Time: {(room?.maxLatencyMs || 0) + 1500}ms
                      </span>
                    </div>

                    <div className="space-y-2">
                      {room?.peers.map((peer) => {
                        const isReady = peer.bufferStatus === 'ready';
                        return (
                          <div
                            key={peer.peerId}
                            className="p-3 rounded-2xl border border-[#B2EBF2] dark:border-white/10 bg-white/75 dark:bg-white/5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <Smartphone className="w-4 h-4 text-[#00897B] dark:text-[#22d3ee] shrink-0" />
                                <span className="text-xs font-bold truncate">{peer.deviceName}</span>
                                <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
                                  {peer.role}
                                </span>
                              </div>

                              <div className="flex items-center gap-2.5 shrink-0">
                                <span className="flex items-center gap-1 text-[11px] font-mono opacity-80">
                                  <Wifi className="w-3.5 h-3.5 text-emerald-500" />
                                  {peer.latencyMs}ms
                                </span>
                                <span
                                  className={`text-[11px] font-bold flex items-center gap-1 ${
                                    isReady
                                      ? 'text-emerald-600 dark:text-emerald-300'
                                      : 'text-amber-600 dark:text-amber-300'
                                  }`}
                                >
                                  {isReady ? (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      Ready
                                    </>
                                  ) : (
                                    <>
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      Buffering {peer.bufferProgress}%
                                    </>
                                  )}
                                </span>
                              </div>
                            </div>

                            {/* RAM Blob Pre-Fetch Progress Bar */}
                            <div className="w-full h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                              <div
                                className={`h-full transition-all duration-150 ${
                                  isReady
                                    ? 'bg-emerald-500'
                                    : 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]'
                                }`}
                                style={{ width: `${peer.bufferProgress}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Host Playback Controls */}
                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    {room?.playbackState === 'playing' ? (
                      <button
                        onClick={() => partySyncService.pauseSyncedPlayback()}
                        className="flex-1 py-3.5 px-4 rounded-2xl text-xs font-extrabold text-white bg-gradient-to-r from-amber-500 to-rose-500 flex items-center justify-center gap-2 shadow-lg active:scale-[0.99] transition-transform"
                      >
                        <Pause className="w-4 h-4" />
                        <span>Pause Synced Playback</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => partySyncService.startSyncedPlayback()}
                        disabled={!room?.allReady}
                        className={`flex-1 py-3.5 px-4 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg transition-all ${
                          room?.allReady
                            ? 'text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] active:scale-[0.99]'
                            : 'bg-black/10 dark:bg-white/10 opacity-55 cursor-not-allowed'
                        }`}
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>
                          {room?.allReady
                            ? 'Start Synced Playback'
                            : 'Waiting for All Devices to Buffer (100%)'}
                        </span>
                      </button>
                    )}

                    <button
                      onClick={() => partySyncService.leaveParty(true)}
                      className="px-4 py-3.5 rounded-2xl text-xs font-bold border border-rose-500/35 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 transition-colors"
                    >
                      End Party
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ================= JOIN PARTY TAB ================= */}
          {activeTab === 'join' && (
            <div className="space-y-4">
              {!snapshot.inRoom || isHost ? (
                <>
                  {/* Camera QR Scanner */}
                  <div className="relative rounded-2xl overflow-hidden bg-black aspect-square max-h-60 w-full mx-auto border border-[#B2EBF2] dark:border-[#d946ef]/35 flex items-center justify-center">
                    {!cameraError ? (
                      <Scanner
                        onScan={(detectedCodes) => {
                          const raw = detectedCodes?.[0]?.rawValue;
                          if (raw) handleJoinCode(raw);
                        }}
                        onError={(err) => {
                          setCameraError(err instanceof Error ? err.message : 'Camera permission unavailable');
                        }}
                        constraints={{ facingMode: 'environment' }}
                        components={{ finder: true }}
                      />
                    ) : (
                      <div className="p-6 text-center text-white/80 space-y-2">
                        <Camera className="w-8 h-8 mx-auto text-[#22d3ee]" />
                        <p className="text-xs font-semibold">Camera scanner unavailable</p>
                        <p className="text-[11px] opacity-70">{cameraError}</p>
                      </div>
                    )}
                  </div>

                  {/* Manual 4-Digit Room Code Entry */}
                  <div className="p-4 rounded-2xl border border-[#B2EBF2] dark:border-white/15 bg-[#E0F7F9]/55 dark:bg-white/5 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-wider opacity-70 block mb-1">
                          Device Label
                        </label>
                        <input
                          type="text"
                          value={deviceName}
                          onChange={(e) => setDeviceName(e.target.value)}
                          placeholder="Living Room Phone"
                          className="w-full px-3 py-2.5 rounded-xl text-xs bg-white/85 dark:bg-black/40 border border-[#B2EBF2] dark:border-white/15 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-bold uppercase tracking-wider opacity-70 block mb-1">
                          4-Digit Party Code
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={joinCodeInput}
                          onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                          placeholder="e.g. 4829"
                          className="w-full px-3 py-2.5 rounded-xl text-sm font-mono font-black tracking-[0.25em] bg-white/85 dark:bg-black/40 border border-[#B2EBF2] dark:border-white/15 focus:outline-none"
                        />
                      </div>
                    </div>

                    <button
                      onClick={() => handleJoinCode(joinCodeInput)}
                      disabled={joinCodeInput.length !== 4}
                      className={`w-full py-3 rounded-xl text-xs font-extrabold text-white transition-all ${
                        joinCodeInput.length === 4
                          ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] active:scale-[0.99]'
                          : 'bg-black/20 dark:bg-white/10 opacity-50 cursor-not-allowed'
                      }`}
                    >
                      Join Party Speaker Room
                    </button>
                  </div>
                </>
              ) : (
                /* Joined Guest Speaker Live Sync Status */
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl border border-[#B2EBF2] dark:border-white/15 bg-[#E0F7F9]/60 dark:bg-white/5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={room?.track?.artwork || currentTrack?.artwork}
                          alt={room?.track?.title || 'Track'}
                          className="w-12 h-12 rounded-xl object-cover bg-black/20 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">
                            {room?.track?.title || 'Waiting for Host to pick a song...'}
                          </p>
                          <p className="text-[11px] opacity-70 truncate">
                            {room?.track?.artist || `Connected to Room ${room?.code}`}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`text-[10px] font-extrabold uppercase px-2 py-1 rounded-lg shrink-0 ${
                          snapshot.localBufferStatus === 'ready'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {snapshot.localBufferStatus === 'ready'
                          ? 'READY IN RAM'
                          : `BUFFERING ${snapshot.localBufferProgress}%`}
                      </span>
                    </div>

                    {/* Local Blob Pre-Fetch Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-semibold opacity-75">
                        <span>
                          {snapshot.relayTransferSource === 'webrtc-p2p'
                            ? 'Loaded via Local Wi-Fi P2P Relay'
                            : snapshot.localBufferStatus === 'ready'
                            ? 'Audio Loaded in Local RAM Blob (Zero Mid-Song Buffering)'
                            : 'Pre-fetching full track into local RAM...'}
                        </span>
                        <span className="font-mono">{snapshot.localBufferProgress}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-150 ${
                            snapshot.localBufferStatus === 'ready'
                              ? 'bg-emerald-500'
                              : 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]'
                          }`}
                          style={{ width: `${snapshot.localBufferProgress}%` }}
                        />
                      </div>
                    </div>

                    {/* NTP 5-Ping Calibration Readout */}
                    <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                      <div className="px-3 py-2 rounded-xl bg-white/75 dark:bg-black/30 border border-[#B2EBF2] dark:border-white/10 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 opacity-75">
                          <Wifi className="w-3.5 h-3.5 text-emerald-500" />
                          Wi-Fi Ping
                        </span>
                        <span className="font-mono font-bold">{snapshot.localLatencyMs} ms</span>
                      </div>
                      <div className="px-3 py-2 rounded-xl bg-white/75 dark:bg-black/30 border border-[#B2EBF2] dark:border-white/10 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 opacity-75">
                          <Activity className="w-3.5 h-3.5 text-[#22d3ee]" />
                          NTP Offset
                        </span>
                        <span className="font-mono font-bold">
                          {snapshot.clockOffsetMs >= 0 ? '+' : ''}
                          {Math.round(snapshot.clockOffsetMs)} ms
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Other Connected Room Speakers */}
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider opacity-70">
                      Room Speakers ({room?.peers.length || 0})
                    </p>
                    {room?.peers.map((peer) => (
                      <div
                        key={peer.peerId}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/70 dark:bg-white/5 border border-[#B2EBF2] dark:border-white/10 text-xs"
                      >
                        <span className="font-semibold truncate">{peer.deviceName}</span>
                        <span className="font-mono text-[11px] opacity-75">
                          {peer.latencyMs}ms • {peer.bufferStatus === 'ready' ? 'Ready' : `${peer.bufferProgress}%`}
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => partySyncService.leaveParty(false)}
                    className="w-full py-3 rounded-xl text-xs font-bold border border-rose-500/35 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 transition-colors"
                  >
                    Leave Party Room
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

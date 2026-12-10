import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  AudioLines,
  Infinity as InfinityIcon,
  ListEnd,
  ListMusic,
  Loader2,
  Plus,
  Radio,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { musicApiService } from '../services/musicApiService';
import { Track } from '../types/music';

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const QueueDrawer: React.FC = () => {
  const {
    isQueueOpen,
    setIsQueueOpen,
    currentTrack,
    isPlaying,
    queue,
    queueIndex,
    priorityQueue,
    queueSourceLabel,
    isShuffled,
    toggleShuffle,
    repeatMode,
    cycleRepeatMode,
    addToQueue,
    removeFromPriorityQueue,
    movePriorityQueueItem,
    clearPriorityQueue,
    playFromPriorityQueue,
    removeFromUpNext,
    moveUpNextItem,
    jumpToUpNext,
    reshuffleUpNext,
    endlessQueueEnabled,
    toggleEndlessQueue,
    isLoadingAutoplay,
    loadMoreAutoplay,
  } = usePlayer();

  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const [quickResults, setQuickResults] = useState<Track[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const upNextWithOffsets = useMemo(() => {
    const start = Math.max(0, queueIndex + 1);
    return queue.slice(start, start + 60).map((track, offset) => ({ track, offset }));
  }, [queue, queueIndex]);

  const contextUpNext = useMemo(
    () => upNextWithOffsets.filter((item) => !item.track.isAutoplay),
    [upNextWithOffsets]
  );

  const autoplayUpNext = useMemo(
    () => upNextWithOffsets.filter((item) => Boolean(item.track.isAutoplay)),
    [upNextWithOffsets]
  );

  const handleQuickSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickQuery.trim()) return;
    setIsSearching(true);
    try {
      const hits = await musicApiService.search(quickQuery.trim());
      setQuickResults(hits.slice(0, 12));
    } catch {
      setQuickResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  if (!isQueueOpen) return null;

  return (
    <div className="fixed inset-0 z-[72] flex items-end sm:items-center sm:justify-end">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-sm transition-opacity"
        onClick={() => setIsQueueOpen(false)}
      />

      <aside className="relative z-10 w-full sm:max-w-md h-[88vh] sm:h-[94vh] sm:mr-3 rounded-t-3xl sm:rounded-3xl border bg-white/95 dark:bg-[#140722]/95 border-[#B2EBF2] dark:border-white/15 text-[#004D40] dark:text-white shadow-2xl backdrop-blur-2xl flex flex-col overflow-hidden">
        {/* Mobile Grab Handle */}
        <div className="w-10 h-1.5 bg-[#004D40]/20 dark:bg-white/20 rounded-full mx-auto mt-3 mb-1 sm:hidden shrink-0" />

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#B2EBF2] dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ListMusic className="w-5 h-5 text-[#00897B] dark:text-[#d946ef] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-extrabold tracking-tight leading-none">Queue</h2>
              <p className="text-[11px] opacity-65 truncate mt-1">
                {priorityQueue.length > 0
                  ? `${priorityQueue.length} queued · ${upNextWithOffsets.length} up next`
                  : endlessQueueEnabled && repeatMode === 'off'
                    ? `${upNextWithOffsets.length} up next · Endless Autoplay`
                    : `${upNextWithOffsets.length} tracks up next`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={toggleEndlessQueue}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                endlessQueueEnabled
                  ? 'bg-[#26c6da]/20 dark:bg-[#22d3ee]/20 text-[#00796B] dark:text-[#22d3ee]'
                  : 'opacity-70 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
              aria-label={endlessQueueEnabled ? 'Turn Endless Autoplay Off' : 'Turn Endless Autoplay On'}
              title={endlessQueueEnabled ? 'Endless Autoplay On' : 'Endless Autoplay Off'}
            >
              <InfinityIcon className="w-4 h-4" />
            </button>

            <button
              onClick={toggleShuffle}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                isShuffled
                  ? 'bg-[#26c6da]/20 dark:bg-[#d946ef]/20 text-[#00796B] dark:text-[#d946ef]'
                  : 'opacity-70 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
              aria-label={isShuffled ? 'Turn Shuffle Off' : 'Turn Shuffle On'}
              title={isShuffled ? 'Shuffle On (Fisher-Yates)' : 'Shuffle Off'}
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              onClick={cycleRepeatMode}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                repeatMode !== 'off'
                  ? 'bg-[#26c6da]/20 dark:bg-[#d946ef]/20 text-[#00796B] dark:text-[#22d3ee]'
                  : 'opacity-70 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10'
              }`}
              aria-label="Cycle repeat mode"
              title={`Repeat: ${repeatMode}`}
            >
              {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </button>

            <button
              onClick={() => setIsQueueOpen(false)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              aria-label="Close Queue"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Queue Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6 no-scrollbar">
          {/* 1. NOW PLAYING */}
          {currentTrack && (
            <section className="space-y-2">
              <h3 className="text-xs font-bold text-[#00796B] dark:text-[#22d3ee] tracking-wide px-1">
                Now Playing
              </h3>
              <div className="p-2.5 rounded-2xl border border-[#26c6da]/35 dark:border-[#d946ef]/35 bg-[#E0F7F9]/75 dark:bg-white/5 flex items-center gap-3">
                <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0">
                  <img
                    src={currentTrack.artwork}
                    alt={currentTrack.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {isPlaying && (
                    <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                      <AudioLines className="w-4 h-4 text-[#22d3ee]" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#00796B] dark:text-[#d946ef] truncate">
                    {currentTrack.title}
                  </p>
                  <p className="text-xs opacity-70 truncate mt-0.5">
                    {currentTrack.artist} · {formatTime(currentTrack.duration)}
                  </p>
                </div>
              </div>
            </section>
          )}

          {/* 2. NEXT IN QUEUE (Priority User Queue) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 px-1">
              <h3 className="text-xs font-bold tracking-wide">
                Next in Queue ({priorityQueue.length})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowQuickAdd((v) => !v)}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#26c6da]/15 dark:bg-[#d946ef]/15 text-[#00796B] dark:text-[#22d3ee] flex items-center gap-1 hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showQuickAdd ? 'Done' : 'Add Songs'}</span>
                </button>
                {priorityQueue.length > 0 && (
                  <button
                    onClick={clearPriorityQueue}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors flex items-center gap-1 whitespace-nowrap"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear queue</span>
                  </button>
                )}
              </div>
            </div>

            {/* Inline Quick Search to Add Songs Directly into Queue */}
            {showQuickAdd && (
              <div className="p-3 rounded-2xl border border-[#B2EBF2] dark:border-white/15 bg-[#E0F7F9]/60 dark:bg-black/30 space-y-2.5">
                <form onSubmit={handleQuickSearch} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
                    <input
                      type="text"
                      value={quickQuery}
                      onChange={(e) => setQuickQuery(e.target.value)}
                      placeholder="Search any song to queue..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-white/90 dark:bg-black/40 border border-[#B2EBF2] dark:border-white/15 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]"
                  >
                    {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Search'}
                  </button>
                </form>

                {quickResults.length > 0 && (
                  <div className="max-h-44 overflow-y-auto space-y-1 pr-1">
                    {quickResults.map((track) => (
                      <div
                        key={`qa_${track.id}`}
                        className="flex items-center justify-between gap-2 p-1.5 rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <img
                            src={track.artwork}
                            alt={track.title}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{track.title}</p>
                            <p className="text-[11px] opacity-65 truncate">{track.artist}</p>
                          </div>
                        </div>
                        <button
                          onClick={() => addToQueue(track)}
                          className="min-h-[36px] px-2.5 rounded-lg text-[11px] font-bold bg-[#26c6da]/20 dark:bg-[#d946ef]/20 text-[#00796B] dark:text-[#22d3ee] flex items-center gap-1 shrink-0"
                        >
                          <ListEnd className="w-3.5 h-3.5" />
                          <span>Queue</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {priorityQueue.length === 0 ? (
              <div className="py-4 px-3 rounded-2xl border border-dashed border-[#B2EBF2] dark:border-white/15 text-center text-xs opacity-65">
                Tap &ldquo;Add to Queue&rdquo; on any song to play it right after the current track.
              </div>
            ) : (
              <div className="divide-y divide-[#B2EBF2]/50 dark:divide-white/10">
                {priorityQueue.map((track, idx) => (
                  <div
                    key={`pq_${track.id}_${idx}`}
                    onClick={() => playFromPriorityQueue(idx)}
                    className="py-2 px-1.5 flex items-center justify-between gap-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="text-[11px] font-mono tabular-nums opacity-50 w-5 text-center shrink-0">
                        {idx + 1}
                      </span>
                      <img
                        src={track.artwork}
                        alt={track.title}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold truncate">{track.title}</p>
                        <p className="text-[11px] opacity-65 truncate">
                          {track.artist} · {formatTime(track.duration)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          movePriorityQueueItem(idx, idx - 1);
                        }}
                        disabled={idx === 0}
                        className="min-h-[36px] min-w-[30px] flex items-center justify-center rounded-lg opacity-65 hover:opacity-100 disabled:opacity-20"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          movePriorityQueueItem(idx, idx + 1);
                        }}
                        disabled={idx === priorityQueue.length - 1}
                        className="min-h-[36px] min-w-[30px] flex items-center justify-center rounded-lg opacity-65 hover:opacity-100 disabled:opacity-20"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFromPriorityQueue(idx);
                        }}
                        className="min-h-[36px] min-w-[30px] flex items-center justify-center rounded-lg text-rose-500/75 hover:text-rose-500"
                        aria-label="Remove from queue"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. NEXT UP (Context Queue — Shuffled or Linear Order) */}
          {contextUpNext.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="min-w-0">
                  <h3 className="text-xs font-bold tracking-wide truncate">
                    Next from: {queueSourceLabel}
                  </h3>
                  <p className="text-[11px] opacity-60">
                    {isShuffled ? 'Shuffled without repeats' : 'Original track order'}
                  </p>
                </div>

                <button
                  onClick={reshuffleUpNext}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-[#B2EBF2] dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10 flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                  title="Shuffle upcoming tracks"
                >
                  <Shuffle className="w-3 h-3 text-[#26c6da] dark:text-[#d946ef]" />
                  <span>{isShuffled ? 'Reshuffle' : 'Shuffle Up Next'}</span>
                </button>
              </div>

              <div className="divide-y divide-[#B2EBF2]/40 dark:divide-white/10">
                {contextUpNext.map(({ track, offset }) => (
                  <div
                    key={`un_${track.id}_${offset}`}
                    onClick={() => jumpToUpNext(offset)}
                    className="py-2 px-1.5 flex items-center justify-between gap-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <img
                        src={track.artwork}
                        alt={track.title}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold truncate">{track.title}</p>
                        <p className="text-[11px] opacity-65 truncate">
                          {track.artist} · {formatTime(track.duration)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          addToQueue(track);
                        }}
                        className="min-h-[36px] min-w-[30px] flex items-center justify-center rounded-lg text-[#00897B] dark:text-[#22d3ee] opacity-80 hover:opacity-100"
                        aria-label="Add to Next in Queue"
                        title="Add to Queue"
                      >
                        <ListEnd className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          moveUpNextItem(offset, offset - 1);
                        }}
                        disabled={offset === 0}
                        className="min-h-[36px] min-w-[28px] flex items-center justify-center rounded-lg opacity-60 hover:opacity-100 disabled:opacity-20"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          moveUpNextItem(offset, offset + 1);
                        }}
                        disabled={offset === upNextWithOffsets.length - 1}
                        className="min-h-[36px] min-w-[28px] flex items-center justify-center rounded-lg opacity-60 hover:opacity-100 disabled:opacity-20"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFromUpNext(offset);
                        }}
                        className="min-h-[36px] min-w-[28px] flex items-center justify-center rounded-lg opacity-55 hover:text-rose-500"
                        aria-label="Remove from Up Next"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 4. NEVER-ENDING AUTOPLAY RADIO (Spotify-style Infinite Recommendations) */}
          <section className="space-y-2.5 pb-4">
            <div className="p-3 rounded-2xl border border-[#B2EBF2] dark:border-white/15 bg-[#E0F7F9]/60 dark:bg-white/5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-[#26c6da]/20 dark:bg-[#22d3ee]/20 text-[#00796B] dark:text-[#22d3ee] flex items-center justify-center shrink-0">
                  <Radio className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold truncate">Autoplay · Endless Queue</p>
                  <p className="text-[11px] opacity-70 truncate">
                    {repeatMode !== 'off'
                      ? `Repeat ${repeatMode === 'one' ? 'song' : 'all'} active`
                      : endlessQueueEnabled
                        ? 'Continuously adds similar songs'
                        : 'Paused · Stops at queue end'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={endlessQueueEnabled}
                aria-label="Toggle Endless Autoplay"
                onClick={toggleEndlessQueue}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  endlessQueueEnabled
                    ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]'
                    : 'bg-black/20 dark:bg-white/15'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    endlessQueueEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {endlessQueueEnabled && repeatMode === 'off' && (
              <>
                {autoplayUpNext.length > 0 && (
                  <div className="divide-y divide-[#B2EBF2]/40 dark:divide-white/10">
                    {autoplayUpNext.map(({ track, offset }) => (
                      <div
                        key={`ap_${track.id}_${offset}`}
                        onClick={() => jumpToUpNext(offset)}
                        className="py-2 px-1.5 flex items-center justify-between gap-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <img
                            src={track.artwork}
                            alt={track.title}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-lg object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold truncate">{track.title}</p>
                            <p className="text-[11px] opacity-65 truncate">
                              {track.artist} · {formatTime(track.duration)}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              addToQueue(track);
                            }}
                            className="min-h-[36px] min-w-[30px] flex items-center justify-center rounded-lg text-[#00897B] dark:text-[#22d3ee] opacity-80 hover:opacity-100"
                            aria-label="Add to Next in Queue"
                            title="Add to Queue"
                          >
                            <ListEnd className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFromUpNext(offset);
                            }}
                            className="min-h-[36px] min-w-[28px] flex items-center justify-center rounded-lg opacity-55 hover:text-rose-500"
                            aria-label="Remove from Autoplay"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  onClick={loadMoreAutoplay}
                  disabled={isLoadingAutoplay}
                  className="w-full py-2.5 rounded-xl border border-[#B2EBF2] dark:border-white/15 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  {isLoadingAutoplay ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#26c6da] dark:text-[#22d3ee]" />
                      <span>Adding similar songs...</span>
                    </>
                  ) : (
                    <>
                      <InfinityIcon className="w-3.5 h-3.5 text-[#00897B] dark:text-[#22d3ee]" />
                      <span>Load More Similar Songs</span>
                    </>
                  )}
                </button>
              </>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
};

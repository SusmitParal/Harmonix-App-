import React from 'react';
import { Clock, Play, Trash2 } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { SongActionMenu } from './SongActionMenu';

export const HistoryTab: React.FC = () => {
  const { history, clearHistory, playTrack, currentTrack } = usePlayer();

  const historyTracks = history.map((h) => h.track);

  return (
    <div className="pb-36 pt-3 px-4 max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black tracking-tight flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#26c6da] dark:text-[#d946ef]" />
            <span>Listening History</span>
          </h1>
          <p className="text-xs opacity-70 mt-0.5">Recently streamed full-length tracks</p>
        </div>

        <div className="flex items-center gap-2">
          {historyTracks.length > 0 && (
            <>
              <button
                onClick={() => playTrack(historyTracks[0], historyTracks)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] flex items-center gap-1.5 shadow"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Play Recent</span>
              </button>
              <button
                onClick={clearHistory}
                className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10"
                title="Clear History"
                aria-label="Clear History"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {history.length === 0 ? (
        <div className="py-16 text-center space-y-2 opacity-70">
          <Clock className="w-10 h-10 mx-auto opacity-50" />
          <p className="text-sm font-bold">No listening history yet</p>
          <p className="text-xs opacity-75">Songs you play will appear here automatically.</p>
        </div>
      ) : (
        <div className="rounded-3xl p-3 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 divide-y divide-[#B2EBF2]/50 dark:divide-white/10">
          {history.map((entry, idx) => {
            const track = entry.track;
            const isCurrent = currentTrack?.id === track.id;
            return (
              <div
                key={`${track.id}_${entry.playedAt}`}
                onClick={() => playTrack(track, historyTracks)}
                className="py-2.5 px-2 flex items-center justify-between gap-3 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 rounded-xl"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="text-xs font-mono opacity-55 w-5 text-center">{idx + 1}</span>
                  <img
                    src={track.artwork}
                    alt={track.title}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h4
                      className={`text-xs font-bold truncate ${
                        isCurrent ? 'text-[#26c6da] dark:text-[#d946ef]' : ''
                      }`}
                    >
                      {track.title}
                    </h4>
                    <p className="text-[11px] opacity-65 truncate">
                      {track.artist} · {new Date(entry.playedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
                <SongActionMenu track={track} />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { Scanner } from '@yudiel/react-qr-scanner';
import { ArrowLeft, Camera, KeyRound, Play, QrCode, Radio, Sparkles, Users } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export function getOrCreateGuestUid(): string {
  try {
    const existing = localStorage.getItem('harmonix_guest_uid');
    if (existing) return existing;
    const generated = `guest_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('harmonix_guest_uid', generated);
    return generated;
  } catch {
    return `guest_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export const PlayTogetherLobby: React.FC = () => {
  const { openPlayTogetherRoom, setView, currentTrack, showToast } = usePlayer();

  const [manualCode, setManualCode] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const handleHostSession = async () => {
    setIsCreating(true);
    const uid = getOrCreateGuestUid();
    const randomCode = `HMX-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    try {
      await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: randomCode,
          hostId: uid,
          currentSong: null,
          queue: [],
          status: 'paused',
          currentTime: 0,
        }),
      });
    } catch {
      // Room will still open gracefully with BroadcastChannel / SSE auto-create
    }

    setIsCreating(false);
    openPlayTogetherRoom(randomCode);
    showToast(`Hosting Room ${randomCode}`);
  };

  const joinByInput = (raw: string) => {
    const val = raw.trim();
    if (!val) return;
    if (val.includes('room=')) {
      try {
        const parsed = new URL(val.startsWith('http') ? val : `${window.location.origin}/${val.replace(/^\/+/, '')}`);
        const r = parsed.searchParams.get('room');
        if (r) {
          openPlayTogetherRoom(r);
          return;
        }
      } catch {
        // fallback below
      }
    }
    openPlayTogetherRoom(val.replace(/[^a-zA-Z0-9_-]/g, ''));
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] pb-24 px-4 pt-4 max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setView('home')}
          className="min-h-[42px] min-w-[42px] rounded-xl flex items-center justify-center bg-white/70 dark:bg-white/5 border border-[#B2EBF2] dark:border-white/10 hover:bg-white dark:hover:bg-white/10"
          aria-label="Back to Home"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl font-black tracking-tight">Play Together</h1>
          <p className="text-xs opacity-70">Synchronized listening rooms with drift compensation</p>
        </div>
      </div>

      {/* Host Session Hero Card */}
      <div className="rounded-3xl p-6 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 backdrop-blur-xl shadow-xl relative overflow-hidden">
        <div className="absolute -right-8 -top-8 w-40 h-40 rounded-full bg-[#26c6da]/20 dark:bg-[#d946ef]/20 blur-2xl pointer-events-none" />
        <div className="relative z-10 space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest bg-[#26c6da]/15 dark:bg-[#d946ef]/20 border border-[#26c6da]/30 dark:border-[#d946ef]/30 text-[#00796B] dark:text-[#d946ef]">
            <Radio className="w-3 h-3" />
            <span>Real-Time Room Sync</span>
          </div>

          <div>
            <h2 className="text-2xl font-extrabold">Host a Listening Session</h2>
            <p className="text-xs opacity-75 mt-1 leading-relaxed">
              Generate a private room code and QR invite. Everyone listens to the exact beat together with sequential queuing and pre-cached resilience.
            </p>
          </div>

          <button
            onClick={handleHostSession}
            disabled={isCreating}
            className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isCreating ? 'Creating Room...' : 'Host a Session'}</span>
          </button>
        </div>
      </div>

      {/* Scan QR or Manual Join */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Scan QR Card */}
        <div className="rounded-3xl p-5 border bg-white/70 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 backdrop-blur-md space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <QrCode className="w-4 h-4 text-[#26c6da] dark:text-[#22d3ee]" />
            <span>Scan QR to Join</span>
          </div>
          <p className="text-xs opacity-70">
            Point your camera at a friend&apos;s Play Together invite code.
          </p>

          {!showScanner ? (
            <button
              onClick={() => {
                setScanError(null);
                setShowScanner(true);
              }}
              className="w-full py-3 rounded-xl border border-[#26c6da]/40 dark:border-[#22d3ee]/40 bg-[#26c6da]/10 dark:bg-[#22d3ee]/10 text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#26c6da]/20 transition-colors"
            >
              <Camera className="w-4 h-4" />
              <span>Open QR Camera</span>
            </button>
          ) : (
            <div className="space-y-2">
              <div className="rounded-2xl overflow-hidden bg-black aspect-square border border-[#B2EBF2] dark:border-white/15">
                {!scanError ? (
                  <Scanner
                    onScan={(codes) => {
                      const raw = codes?.[0]?.rawValue;
                      if (raw) {
                        setShowScanner(false);
                        joinByInput(raw);
                      }
                    }}
                    onError={(err) => {
                      setScanError(err instanceof Error ? err.message : 'Camera access blocked');
                    }}
                    constraints={{ facingMode: 'environment' }}
                  />
                ) : (
                  <div className="h-full flex flex-col items-center justify-center p-4 text-center text-white text-xs">
                    <p>{scanError}</p>
                  </div>
                )}
              </div>
              <button
                onClick={() => setShowScanner(false)}
                className="w-full py-2 text-xs font-semibold opacity-70 hover:opacity-100"
              >
                Close Camera
              </button>
            </div>
          )}
        </div>

        {/* Manual Room Code Entry */}
        <div className="rounded-3xl p-5 border bg-white/70 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 backdrop-blur-md space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold">
              <KeyRound className="w-4 h-4 text-[#26c6da] dark:text-[#d946ef]" />
              <span>Manual Room Code</span>
            </div>
            <p className="text-xs opacity-70">
              Enter a room ID (like HMX-4A9K) or paste an invite link.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              joinByInput(manualCode);
            }}
            className="space-y-2.5 pt-2"
          >
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Enter Room Code..."
              className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono border bg-[#E0F7F9]/60 dark:bg-black/40 border-[#B2EBF2] dark:border-white/15 focus:outline-none focus:border-[#26c6da] dark:focus:border-[#d946ef]"
            />
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="w-full py-3 rounded-xl bg-[#004D40] dark:bg-white/15 hover:opacity-90 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Join Room</span>
            </button>
          </form>
        </div>
      </div>

      {/* Info Footer */}
      <div className="flex items-center justify-center gap-2 text-[11px] opacity-60 pt-2">
        <Users className="w-3.5 h-3.5" />
        <span>Exiting a room keeps your active song playing seamlessly</span>
      </div>
    </div>
  );
};

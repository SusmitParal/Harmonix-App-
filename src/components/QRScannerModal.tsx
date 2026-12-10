import React, { useState } from 'react';
import { Scanner } from '@yudiel/react-qr-scanner';
import { Camera, Link2, QrCode, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { CURATED_CATALOG, musicApiService } from '../services/musicApiService';

export const QRScannerModal: React.FC = () => {
  const {
    isQrScannerOpen,
    setIsQrScannerOpen,
    openPlayTogetherRoom,
    playTrack,
    setView,
    showToast,
  } = usePlayer();

  const [manualValue, setManualValue] = useState('');
  const [cameraError, setCameraError] = useState<string | null>(null);

  if (!isQrScannerOpen) return null;

  const handlePayload = async (rawValue: string) => {
    const val = (rawValue || '').trim();
    if (!val) return;

    // 1. Check Play Together room link: /?room=<roomId> or bare room code
    try {
      if (val.includes('room=')) {
        const parsed = new URL(val.startsWith('http') ? val : `${window.location.origin}/${val.replace(/^\/+/, '')}`);
        const roomId = parsed.searchParams.get('room');
        if (roomId) {
          setIsQrScannerOpen(false);
          openPlayTogetherRoom(roomId);
          showToast(`Joined Play Together room ${roomId}`);
          return;
        }
      }
    } catch {
      // ignore URL parse error
    }

    // 2. Check Track deep link: #track=<id> or ?track=<id>
    if (val.includes('track=')) {
      const match = val.match(/track=([^&#]+)/);
      if (match?.[1]) {
        const trackId = decodeURIComponent(match[1]);
        const localHit = CURATED_CATALOG.find((t) => t.id === trackId);
        setIsQrScannerOpen(false);
        if (localHit) {
          playTrack(localHit);
          return;
        }
        const byId = await musicApiService.search(trackId);
        if (byId.length > 0) {
          playTrack(byId[0], byId);
          return;
        }
      }
    }

    // 3. Bare room code (e.g., HMX-8421 or 6+ alphanumeric code)
    if (/^(HMX-[A-Z0-9]+|[A-Z0-9]{5,12})$/i.test(val) && !val.includes(' ')) {
      setIsQrScannerOpen(false);
      openPlayTogetherRoom(val.toUpperCase());
      showToast(`Joining room ${val.toUpperCase()}...`);
      return;
    }

    // 4. Fallback: search query
    setIsQrScannerOpen(false);
    setView('search');
    showToast(`Scanned code: ${val}`);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handlePayload(manualValue);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-md"
        onClick={() => setIsQrScannerOpen(false)}
      />

      <div className="relative w-full max-w-md rounded-3xl p-5 shadow-2xl z-10 border bg-white/95 dark:bg-[#140722]/95 border-[#B2EBF2] dark:border-white/10 text-[#004D40] dark:text-white backdrop-blur-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-[#B2EBF2] dark:border-white/10">
          <div className="flex items-center gap-2">
            <QrCode className="w-5 h-5 text-[#26c6da] dark:text-[#d946ef]" />
            <h3 className="text-base font-bold">QR Scanner</h3>
          </div>
          <button
            onClick={() => setIsQrScannerOpen(false)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Close QR Scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs opacity-75 mt-3 mb-3">
          Scan a Play Together invite QR or Harmonix track code to jump straight in.
        </p>

        {/* Camera Viewport */}
        <div className="relative rounded-2xl overflow-hidden bg-black aspect-square max-h-64 w-full mx-auto border border-[#B2EBF2] dark:border-[#d946ef]/30 flex items-center justify-center">
          {!cameraError ? (
            <Scanner
              onScan={(detectedCodes) => {
                const raw = detectedCodes?.[0]?.rawValue;
                if (raw) handlePayload(raw);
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
              <p className="text-xs font-medium">Camera preview unavailable</p>
              <p className="text-[11px] opacity-70">{cameraError}</p>
            </div>
          )}
        </div>

        {/* Manual Room Code / Invite URL Entry */}
        <form onSubmit={handleManualSubmit} className="mt-4 space-y-2">
          <label className="text-[11px] font-semibold uppercase tracking-wider opacity-75 flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5" />
            <span>Or paste Invite URL / Room Code</span>
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualValue}
              onChange={(e) => setManualValue(e.target.value)}
              placeholder="e.g. HMX-8421 or /?room=..."
              className="flex-1 px-3 py-2.5 rounded-xl text-xs border bg-[#E0F7F9]/60 dark:bg-black/40 border-[#B2EBF2] dark:border-white/15 focus:outline-none focus:border-[#26c6da] dark:focus:border-[#d946ef]"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] active:scale-95 transition-transform"
            >
              Join
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

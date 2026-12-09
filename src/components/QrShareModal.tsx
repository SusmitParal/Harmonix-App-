import React, { useState } from 'react';
import { Check, Copy, QrCode, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export const QrShareModal: React.FC = () => {
  const { isQrModalOpen, setIsQrModalOpen, currentTrack, audioQuality, showToast } = usePlayer();
  const [copied, setCopied] = useState(false);

  if (!isQrModalOpen || !currentTrack) return null;

  const shareUrl = `${window.location.origin}/#track=${encodeURIComponent(currentTrack.id)}`;

  const handleCopy = () => {
    navigator.clipboard?.writeText(shareUrl).then(() => {
      setCopied(true);
      showToast('Track link copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {
      showToast('Track link: ' + shareUrl);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
        onClick={() => setIsQrModalOpen(false)}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-sm bg-[#121522] border border-violet-500/20 rounded-3xl p-6 shadow-2xl text-center z-10 animate-in zoom-in-95 duration-150">
        <button
          onClick={() => setIsQrModalOpen(false)}
          className="absolute top-4 right-4 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white"
          aria-label="Close QR Modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center justify-center gap-1.5 text-violet-400 mb-1">
          <QrCode className="w-5 h-5" />
          <span className="text-xs font-bold uppercase tracking-wider">Harmonix Track Share</span>
        </div>

        <h3 className="text-lg font-bold text-white mb-4">Scan &amp; Listen in Hi-Fi</h3>

        {/* Generated High-Resolution SVG QR Matrix */}
        <div className="bg-white p-4 rounded-2xl inline-block shadow-lg border-4 border-violet-600/30 mb-4">
          <svg
            className="w-48 h-48"
            viewBox="0 0 29 29"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Top Left Corner Anchor */}
            <rect x="2" y="2" width="7" height="7" fill="#0b0d13" />
            <rect x="3" y="3" width="5" height="5" fill="#ffffff" />
            <rect x="4" y="4" width="3" height="3" fill="#6d28d9" />

            {/* Top Right Corner Anchor */}
            <rect x="20" y="2" width="7" height="7" fill="#0b0d13" />
            <rect x="21" y="3" width="5" height="5" fill="#ffffff" />
            <rect x="22" y="4" width="3" height="3" fill="#6d28d9" />

            {/* Bottom Left Corner Anchor */}
            <rect x="2" y="20" width="7" height="7" fill="#0b0d13" />
            <rect x="3" y="21" width="5" height="5" fill="#ffffff" />
            <rect x="4" y="22" width="3" height="3" fill="#6d28d9" />

            {/* Simulated Data Pattern Matrix */}
            <rect x="11" y="2" width="2" height="2" fill="#0b0d13" />
            <rect x="14" y="2" width="1" height="3" fill="#0b0d13" />
            <rect x="16" y="2" width="2" height="1" fill="#0b0d13" />
            <rect x="2" y="11" width="3" height="1" fill="#0b0d13" />
            <rect x="4" y="13" width="2" height="2" fill="#0b0d13" />
            <rect x="7" y="11" width="2" height="3" fill="#0b0d13" />
            <rect x="11" y="6" width="3" height="2" fill="#0b0d13" />
            <rect x="15" y="7" width="2" height="2" fill="#0b0d13" />
            <rect x="10" y="10" width="9" height="9" rx="2" fill="#7c3aed" />
            {/* Center Logo glyph */}
            <circle cx="14.5" cy="14.5" r="2.5" fill="#ffffff" />
            <polygon points="14,13 16,14.5 14,16" fill="#7c3aed" />

            {/* Lower matrix elements */}
            <rect x="11" y="21" width="3" height="2" fill="#0b0d13" />
            <rect x="15" y="20" width="2" height="4" fill="#0b0d13" />
            <rect x="20" y="11" width="2" height="2" fill="#0b0d13" />
            <rect x="23" y="13" width="3" height="2" fill="#0b0d13" />
            <rect x="21" y="17" width="4" height="2" fill="#0b0d13" />
            <rect x="22" y="22" width="2" height="3" fill="#0b0d13" />
            <rect x="25" y="24" width="2" height="2" fill="#0b0d13" />
          </svg>
        </div>

        {/* Track Card Preview */}
        <div className="bg-white/5 border border-white/10 rounded-xl p-2.5 flex items-center gap-3 text-left mb-4">
          <img
            src={currentTrack.artwork}
            alt={currentTrack.title}
            className="w-10 h-10 rounded-lg object-cover"
          />
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-semibold text-white truncate">{currentTrack.title}</h4>
            <p className="text-[11px] text-slate-400 truncate">{currentTrack.artist}</p>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 bg-violet-950 text-violet-300 rounded border border-violet-800/50 shrink-0">
            {audioQuality === '160k' ? '160K AAC' : '320K AAC'}
          </span>
        </div>

        {/* Action Button */}
        <button
          onClick={handleCopy}
          className="w-full py-3 px-4 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-violet-900/40 active:scale-98 transition-all"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'Link Copied to Clipboard!' : 'Copy Harmonix Web Link'}</span>
        </button>
      </div>
    </div>
  );
};

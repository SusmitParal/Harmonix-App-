import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, QrCode, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export const QrShareModal: React.FC = () => {
  const {
    isQrModalOpen,
    setIsQrModalOpen,
    shareTargetTrack,
    currentTrack,
    audioQuality,
    showToast,
  } = usePlayer();
  const [copied, setCopied] = useState(false);

  const trackToShare = shareTargetTrack || currentTrack;
  if (!isQrModalOpen || !trackToShare) return null;

  const shareUrl = `${window.location.origin}/#track=${encodeURIComponent(trackToShare.id)}`;

  const handleCopy = () => {
    navigator.clipboard
      ?.writeText(shareUrl)
      .then(() => {
        setCopied(true);
        showToast('Track link copied to clipboard!');
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        showToast('Track link ready to share');
      });
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-md transition-opacity"
        onClick={() => setIsQrModalOpen(false)}
      />

      <div className="relative w-full max-w-sm rounded-3xl p-6 shadow-2xl text-center z-10 border bg-white dark:bg-[#140722] border-[#B2EBF2] dark:border-[#d946ef]/30 text-[#004D40] dark:text-white">
        <button
          onClick={() => setIsQrModalOpen(false)}
          className="absolute top-4 right-4 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
          aria-label="Close QR Modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center justify-center gap-1.5 text-[#26c6da] dark:text-[#d946ef] mb-1">
          <QrCode className="w-5 h-5" />
          <span className="text-xs font-bold uppercase tracking-wider">Harmonix Track Share</span>
        </div>

        <h3 className="text-lg font-extrabold mb-4">Scan &amp; Listen in Hi-Fi</h3>

        <div className="bg-white p-4 rounded-2xl inline-block shadow-lg border-4 border-[#26c6da]/30 dark:border-[#d946ef]/30 mb-4">
          <QRCodeSVG
            value={shareUrl}
            size={192}
            bgColor="#ffffff"
            fgColor="#0f0518"
            level="M"
          />
        </div>

        <div className="rounded-xl p-2.5 flex items-center gap-3 text-left mb-4 border bg-[#E0F7F9]/60 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10">
          <img
            src={trackToShare.artwork}
            alt={trackToShare.title}
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-lg object-cover"
          />
          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-bold truncate">{trackToShare.title}</h4>
            <p className="text-[11px] opacity-70 truncate">{trackToShare.artist}</p>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded border bg-[#26c6da]/15 dark:bg-[#d946ef]/20 border-[#26c6da]/40 dark:border-[#d946ef]/40 shrink-0">
            {audioQuality === '160k' ? '160K AAC' : '320K AAC'}
          </span>
        </div>

        <button
          onClick={handleCopy}
          className="w-full py-3 px-4 bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg active:scale-98 transition-all"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'Link Copied to Clipboard!' : 'Copy Harmonix Web Link'}</span>
        </button>
      </div>
    </div>
  );
};

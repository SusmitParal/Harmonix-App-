import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Share2, Users, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

interface PlayTogetherModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
}

export const PlayTogetherModal: React.FC<PlayTogetherModalProps> = ({ isOpen, onClose, roomId }) => {
  const { showToast } = usePlayer();
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const shareUrl = `${window.location.origin}/?room=${encodeURIComponent(roomId)}`;

  const handleCopy = () => {
    navigator.clipboard
      ?.writeText(shareUrl)
      .then(() => {
        setCopied(true);
        showToast('Invite link copied!');
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => {
        showToast('Copy the link above to invite friends');
      });
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-md" onClick={onClose} />

      <div className="relative w-full max-w-sm rounded-3xl p-6 shadow-2xl text-center z-10 border bg-white dark:bg-[#140722] border-[#B2EBF2] dark:border-[#d946ef]/30 text-[#004D40] dark:text-white">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
          aria-label="Close Invite Modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center justify-center gap-1.5 text-[#26c6da] dark:text-[#d946ef] mb-1">
          <Users className="w-4 h-4" />
          <span className="text-xs font-bold uppercase tracking-wider">Play Together Invite</span>
        </div>

        <h3 className="text-lg font-extrabold mb-1">Listen Together Live</h3>
        <p className="text-xs opacity-70 mb-4 font-mono">Room ID: {roomId}</p>

        <div className="bg-white p-4 rounded-2xl inline-block shadow-lg border-4 border-[#26c6da]/30 dark:border-[#d946ef]/30 mb-4">
          <QRCodeSVG value={shareUrl} size={184} bgColor="#ffffff" fgColor="#0f0518" level="M" />
        </div>

        <div className="mb-4">
          <input
            type="text"
            readOnly
            value={shareUrl}
            onClick={(e) => (e.target as HTMLInputElement).select()}
            className="w-full px-3 py-2 rounded-xl text-[11px] font-mono text-center border bg-[#E0F7F9]/70 dark:bg-black/40 border-[#B2EBF2] dark:border-white/15 focus:outline-none select-all"
          />
        </div>

        <button
          onClick={handleCopy}
          className="w-full py-3 px-4 bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg active:scale-98 transition-all"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? 'Invite Link Copied!' : 'Copy Invite Link'}</span>
          {!copied && <Share2 className="w-3.5 h-3.5 opacity-80" />}
        </button>
      </div>
    </div>
  );
};

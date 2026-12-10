import React, { useState } from 'react';
import { Activity, Mic, Radio, Speaker, Volume2, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { audioEngine } from '../services/audioEngine';
import { echoSyncService } from '../services/echoSync';
import { SpeakerRole } from '../types/music';

export const EchoSyncModal: React.FC = () => {
  const { isEchoSyncOpen, setIsEchoSyncOpen, showToast } = usePlayer();

  const [syncEnabled, setSyncEnabled] = useState(() => audioEngine.getSyncLatency() > 0);
  const [deviceRole, setDeviceRole] = useState<'host' | 'peer'>('peer');
  const [speakerRole, setSpeakerRole] = useState<SpeakerRole>('center');
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [calibratedLatency, setCalibratedLatency] = useState<number | null>(() => {
    const cur = audioEngine.getSyncLatency();
    return cur > 0 ? cur : null;
  });

  if (!isEchoSyncOpen) return null;

  const handleToggleSync = () => {
    const next = !syncEnabled;
    setSyncEnabled(next);
    if (!next) {
      audioEngine.setSyncLatency(0);
      setCalibratedLatency(null);
      showToast('Acoustic EchoSync disabled');
    } else if (calibratedLatency) {
      audioEngine.setSyncLatency(calibratedLatency);
    }
  };

  const handleCalibrate = async () => {
    setIsCalibrating(true);
    try {
      if (deviceRole === 'host') {
        await echoSyncService.emitChirp();
        setSyncEnabled(true);
        const baseline = calibratedLatency || 12;
        setCalibratedLatency(baseline);
        audioEngine.setSyncLatency(baseline);
        showToast('Emitted 17-19 kHz acoustic chirp');
      } else {
        const result = await echoSyncService.listenForChirp(5000);
        setSyncEnabled(true);
        setCalibratedLatency(result.latencyMs);
        audioEngine.setSyncLatency(result.latencyMs);
        showToast(
          result.detected
            ? `Acoustic peak locked: ${result.latencyMs}ms delay`
            : `Baseline calibrated: ${result.latencyMs}ms delay`
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Microphone calibration unavailable');
    } finally {
      setIsCalibrating(false);
    }
  };

  const speakerRoles: Array<{ id: SpeakerRole; label: string }> = [
    { id: 'left', label: 'Left Channel' },
    { id: 'right', label: 'Right Channel' },
    { id: 'center', label: 'Center Full' },
    { id: 'sub', label: 'Sub Woofer' },
  ];

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md"
        onClick={() => {
          echoSyncService.stopListening();
          setIsEchoSyncOpen(false);
        }}
      />

      {/* Dedicated Studio Dark Surface (#0a0512) */}
      <div className="relative w-full max-w-md rounded-3xl p-6 shadow-2xl z-10 bg-[#0a0512] border border-[#d946ef]/30 text-white space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-[#22d3ee]" />
            <div>
              <h3 className="text-base font-extrabold tracking-tight">Shared Device Sync</h3>
              <p className="text-[11px] text-white/60">17–19 kHz Acoustic Phase Alignment</p>
            </div>
          </div>
          <button
            onClick={() => {
              echoSyncService.stopListening();
              setIsEchoSyncOpen(false);
            }}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-white/70 hover:text-white hover:bg-white/10"
            aria-label="Close Shared Device Sync"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Enable Acoustic Sync Toggle */}
        <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold">Enable Acoustic Sync</p>
            <p className="text-[11px] text-white/60">Routes audio through phase-aligned DelayNode</p>
          </div>
          <button
            onClick={handleToggleSync}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
              syncEnabled ? 'bg-[#d946ef] text-white shadow' : 'bg-white/10 text-white/60'
            }`}
          >
            {syncEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Acoustic Role Selector */}
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-white/65">
            Acoustic Device Role
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setDeviceRole('host')}
              className={`p-3 rounded-2xl border text-left transition-all ${
                deviceRole === 'host'
                  ? 'bg-[#d946ef]/20 border-[#d946ef] text-white'
                  : 'bg-white/5 border-white/10 text-white/70'
              }`}
            >
              <Volume2 className="w-4 h-4 text-[#d946ef] mb-1" />
              <p className="text-xs font-bold">Acoustic Host</p>
              <p className="text-[10px] text-white/60">Emits 50ms 17–19kHz chirp</p>
            </button>

            <button
              onClick={() => setDeviceRole('peer')}
              className={`p-3 rounded-2xl border text-left transition-all ${
                deviceRole === 'peer'
                  ? 'bg-[#22d3ee]/20 border-[#22d3ee] text-white'
                  : 'bg-white/5 border-white/10 text-white/70'
              }`}
            >
              <Mic className="w-4 h-4 text-[#22d3ee] mb-1" />
              <p className="text-xs font-bold">Acoustic Peer</p>
              <p className="text-[10px] text-white/60">Detects mic peak &amp; aligns</p>
            </button>
          </div>
        </div>

        {/* Speaker Role Assignment */}
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-white/65 flex items-center gap-1.5">
            <Speaker className="w-3.5 h-3.5" />
            <span>Speaker Role</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            {speakerRoles.map((role) => (
              <button
                key={role.id}
                onClick={() => setSpeakerRole(role.id)}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                  speakerRole === role.id
                    ? 'bg-white/15 border-[#22d3ee] text-white'
                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                }`}
              >
                {role.label}
              </button>
            ))}
          </div>
        </div>

        {/* Fine Manual Latency Adjustment (0-2000ms) */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="text-white/75 font-semibold">Manual Phase Offset</span>
            <span className="font-mono text-[#22d3ee] font-bold">
              {calibratedLatency ?? 0} ms
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={2000}
            step={5}
            value={calibratedLatency ?? 0}
            onChange={(e) => {
              const ms = parseInt(e.target.value, 10);
              setCalibratedLatency(ms);
              setSyncEnabled(ms > 0);
              audioEngine.setSyncLatency(ms);
            }}
            className="w-full cursor-pointer"
          />
        </div>

        {/* Live Calibration Action & Readout */}
        <div className="space-y-3 pt-1">
          <button
            onClick={handleCalibrate}
            disabled={isCalibrating}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#d946ef] to-[#22d3ee] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg active:scale-98 transition-all disabled:opacity-60"
          >
            <Activity className={`w-4 h-4 ${isCalibrating ? 'animate-spin' : ''}`} />
            <span>
              {isCalibrating
                ? deviceRole === 'host'
                  ? 'Emitting Chirp...'
                  : 'Listening for Chirp...'
                : 'Calibrate Space'}
            </span>
          </button>

          <div className="text-center text-[11px] font-mono py-2 px-3 rounded-xl bg-white/5 border border-white/10">
            {calibratedLatency !== null && calibratedLatency > 0 ? (
              <span className="text-[#22d3ee]">
                Synchronized. Dynamic Latency: {calibratedLatency}ms
              </span>
            ) : (
              <span className="text-white/50">Uncalibrated</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

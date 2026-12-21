import { findMusicPreset } from '@wedora/shared';

export interface PresetPlayerHandle {
  stop: () => void;
}

/**
 * Plays a gentle polyphonic ambient wedding melody for built-in presets using Web Audio API.
 * Returns null when Web Audio is unavailable (e.g. test DOM environments).
 */
export function startPresetCeremonyMusic(presetId: string): PresetPlayerHandle | null {
  const preset = findMusicPreset(presetId);
  if (!preset || typeof window === 'undefined') {
    return null;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) {
    return null;
  }

  const ctx = new AudioCtx();
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {
      // Browser autoplay policy may suspend until first user gesture.
    });
  }

  const stepMs = Math.round((60 / preset.tempoBpm) * 1000);
  let stepIndex = 0;
  let stopped = false;

  const playNote = () => {
    if (stopped || ctx.state !== 'running') return;
    const freq = preset.notesHz[stepIndex % preset.notesHz.length]!;
    stepIndex += 1;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = preset.id === 'addis-serenade' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.45, stepMs / 1000));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + Math.max(0.5, stepMs / 1000 + 0.05));
  };

  playNote();
  const intervalId = window.setInterval(playNote, stepMs);

  return {
    stop() {
      stopped = true;
      window.clearInterval(intervalId);
      if (ctx.state !== 'closed') {
        void ctx.close().catch(() => {
          // Ignore close errors.
        });
      }
    },
  };
}

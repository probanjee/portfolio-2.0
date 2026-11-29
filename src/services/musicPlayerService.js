const SYNTH_PRESETS = {
  midnight: {
    stepMs: 2600,
    cutoffHz: 880,
    chords: [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [164.81, 196.0, 246.94, 293.66], // Em7
    ],
  },
  cipher: {
    stepMs: 2900,
    cutoffHz: 760,
    chords: [
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [146.83, 196.0, 220.0, 293.66], // Dsus4
    ],
  },
  kernel: {
    stepMs: 2400,
    cutoffHz: 940,
    chords: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 440.0], // Am9
      [174.61, 220.0, 261.63, 349.23], // Fmaj7
      [196.0, 246.94, 293.66, 349.23], // G6
    ],
  },
};

export const formatTime = (seconds) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const toTitleCase = (str) =>
  str
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

export const parseTrackFromFilename = (filePathOrName) => {
  const rawName = String(filePathOrName || '').split(/[\\/]/).pop() || '';
  const baseName = rawName.replace(/\.[^/.]+$/, '').trim();
  if (!baseName) {
    return { title: 'Untitled Track', artist: 'Local Audio' };
  }

  const parts = baseName.split(/\s+-\s+/);
  if (parts.length >= 2) {
    const artist = toTitleCase(parts[0]);
    const title = toTitleCase(parts.slice(1).join(' - '));
    return { title: title || 'Untitled Track', artist: artist || 'Local Audio' };
  }

  return {
    title: toTitleCase(baseName),
    artist: 'Local Audio',
  };
};

export const cycleLoopMode = (currentMode) => {
  if (currentMode === 'off') return 'all';
  if (currentMode === 'all') return 'one';
  return 'off';
};

export const getNextTrackIndex = ({
  currentIndex,
  total,
  shuffle = false,
  loopMode = 'all',
  direction = 1,
  autoAdvance = false,
  randomFn = Math.random,
}) => {
  if (!Number.isFinite(total) || total <= 0) return -1;
  const safeIndex = Math.max(0, Math.min(total - 1, currentIndex || 0));

  if (autoAdvance && loopMode === 'one') {
    return safeIndex;
  }

  if (direction === 0) return safeIndex;

  if (shuffle && total > 1 && direction > 0) {
    let candidate = Math.floor(randomFn() * total);
    if (candidate === safeIndex) {
      candidate = (safeIndex + 1) % total;
    }
    return candidate;
  }

  const next = safeIndex + (direction > 0 ? 1 : -1);

  if (autoAdvance && loopMode === 'off' && next >= total) {
    return -1;
  }

  return ((next % total) + total) % total;
};

export const buildInitialPlaylist = (discoveredTracks = [], configuredTracks = []) => {
  const seen = new Set();
  const merged = [];

  for (const track of [...discoveredTracks, ...configuredTracks]) {
    if (!track || (!track.src && !track.synthPreset)) continue;
    const key = String(track.id || track.src || track.title || '').toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push({
      album: 'Portfolio Selection',
      duration: 200,
      ...track,
    });
  }

  return merged;
};

export const loadBundledMusicTracks = () => {
  const modules = import.meta.glob('../assets/music/*.{mp3,wav,ogg,m4a,flac,aac}', {
    eager: true,
    query: '?url',
    import: 'default',
  });

  return Object.entries(modules)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([filePath, url], idx) => {
      const meta = parseTrackFromFilename(filePath);
      return {
        id: `bundled-${idx}-${meta.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        title: meta.title,
        artist: meta.artist,
        album: 'Custom Playlist',
        src: url,
        duration: 0,
      };
    });
};

/**
 * Generates gentle, lowpass-filtered ambient synth pads via Web Audio API so built-in
 * portfolio tracks play pleasant background chords without external MP3 assets.
 */
export class AmbientSynthEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.filterNode = null;
    this.activeVoices = [];
    this.stepTimer = null;
    this.chordIndex = 0;
    this.volume = 0.65;
    this.muted = false;
    this.isPlaying = false;
    this.presetKey = 'midnight';
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = 'lowpass';
      this.filterNode.frequency.value = 880;
      this.filterNode.Q.value = 0.7;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;

      this.filterNode.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  applyGain(target) {
    if (!this.ctx || !this.masterGain) return;
    const effective = this.muted ? 0 : Math.max(0, Math.min(1, target)) * 0.16;
    this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.08);
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.65));
    if (this.isPlaying) {
      this.applyGain(this.volume);
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.isPlaying) {
      this.applyGain(this.volume);
    }
  }

  clearVoices() {
    for (const voice of this.activeVoices) {
      try {
        const now = this.ctx ? this.ctx.currentTime : 0;
        voice.gain.gain.setTargetAtTime(0.0001, now, 0.12);
        voice.osc.stop(now + 0.45);
      } catch {
        // Ignore oscillators that already stopped cleanly.
      }
    }
    this.activeVoices = [];
  }

  playChord(frequencies, durationSec) {
    if (!this.ctx || !this.filterNode) return;
    this.clearVoices();

    const now = this.ctx.currentTime;
    for (let i = 0; i < frequencies.length; i++) {
      const freq = frequencies[i];
      const osc = this.ctx.createOscillator();
      const voiceGain = this.ctx.createGain();

      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(i % 2 === 0 ? -4 : 4, now);

      voiceGain.gain.setValueAtTime(0.0001, now);
      voiceGain.gain.linearRampToValueAtTime(0.24 / frequencies.length, now + 0.35);
      voiceGain.gain.setTargetAtTime(0.001, now + Math.max(0.8, durationSec - 0.5), 0.35);

      osc.connect(voiceGain);
      voiceGain.connect(this.filterNode);

      osc.start(now);
      osc.stop(now + durationSec + 0.6);
      this.activeVoices.push({ osc, gain: voiceGain });
    }
  }

  start(presetKey = 'midnight') {
    this.stop();
    const ctx = this.ensureContext();
    if (!ctx) return false;

    const preset = SYNTH_PRESETS[presetKey] || SYNTH_PRESETS.midnight;
    this.presetKey = presetKey;
    this.chordIndex = 0;
    this.isPlaying = true;
    this.filterNode.frequency.setTargetAtTime(preset.cutoffHz, ctx.currentTime, 0.1);
    this.applyGain(this.volume);

    const tick = () => {
      if (!this.isPlaying) return;
      const chord = preset.chords[this.chordIndex % preset.chords.length];
      this.playChord(chord, preset.stepMs / 1000);
      this.chordIndex = (this.chordIndex + 1) % preset.chords.length;
    };

    tick();
    this.stepTimer = setInterval(tick, preset.stepMs);
    return true;
  }

  stop() {
    this.isPlaying = false;
    if (this.stepTimer) {
      clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    this.applyGain(0);
    this.clearVoices();
  }

  dispose() {
    this.stop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

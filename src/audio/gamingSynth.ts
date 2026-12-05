export type TrackId = "neon-vault" | "8bit-arcade" | "boss-pulse";

export interface GamingTrack {
  id: TrackId;
  label: string;
  bpm: number;
}

export const GAMING_TRACKS: readonly GamingTrack[] = [
  { id: "neon-vault", label: "Neon Vault", bpm: 118 },
  { id: "8bit-arcade", label: "8-Bit Arcade", bpm: 132 },
  { id: "boss-pulse", label: "Boss Pulse", bpm: 124 }
];

export interface AudioEnergy {
  bass: number;
  mid: number;
  high: number;
  beatPulse: number;
  isPlaying: boolean;
}

export interface AudioSnapshot {
  isPlaying: boolean;
  trackId: TrackId;
  volume: number;
  userPaused: boolean;
}

const VOLUME_STORAGE_KEY = "gaming-bgm-volume-v1";
const TRACK_STORAGE_KEY = "gaming-bgm-track-v1";
const PAUSED_STORAGE_KEY = "gaming-bgm-paused-v1";

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface TrackPattern {
  bpm: number;
  bassMidi: readonly (number | null)[];
  leadMidi: readonly (number | null)[];
  arpMidi: readonly (number | null)[];
  padChords: readonly (readonly number[])[];
  kickSteps: readonly number[];
  snareSteps: readonly number[];
  hatSteps: readonly number[];
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  arpWave: OscillatorType;
}

// 32-step (2-bar) 16th-note patterns in D minor / Dorian for authentic game BGM feel
const TRACK_PATTERNS: Record<TrackId, TrackPattern> = {
  "neon-vault": {
    bpm: 118,
    leadWave: "sawtooth",
    bassWave: "sawtooth",
    arpWave: "triangle",
    // D2 -> Bb1 -> C2 -> A1 driving 8th pulse
    bassMidi: [
      38, null, 38, 38, 38, null, 38, 45,
      34, null, 34, 34, 34, null, 34, 41,
      36, null, 36, 36, 36, null, 36, 43,
      33, null, 33, 33, 33, null, 36, 40
    ],
    leadMidi: [
      62, null, 69, null, 65, null, 64, 62,
      58, null, 65, null, 62, null, 60, null,
      60, null, 67, null, 64, null, 62, 60,
      57, null, 64, null, 69, null, 67, 64
    ],
    arpMidi: [
      74, 77, 81, 77, 74, 77, 81, 86,
      70, 74, 77, 74, 70, 74, 77, 82,
      72, 76, 79, 76, 72, 76, 79, 84,
      69, 72, 76, 72, 69, 76, 79, 81
    ],
    padChords: [
      [50, 57, 62],
      [46, 53, 58],
      [48, 55, 60],
      [45, 52, 57]
    ],
    kickSteps: [0, 4, 8, 12, 16, 20, 24, 28],
    snareSteps: [4, 12, 20, 28],
    hatSteps: [2, 6, 10, 14, 18, 22, 26, 30, 31]
  },
  "8bit-arcade": {
    bpm: 132,
    leadWave: "square",
    bassWave: "triangle",
    arpWave: "square",
    bassMidi: [
      40, 52, 40, 52, 40, 52, 40, 47,
      36, 48, 36, 48, 36, 48, 36, 43,
      38, 50, 38, 50, 38, 50, 38, 45,
      35, 47, 35, 47, 38, 50, 43, 55
    ],
    leadMidi: [
      64, 67, 71, null, 76, null, 74, 71,
      72, null, 67, null, 64, null, 67, null,
      69, 72, 76, null, 74, null, 72, 69,
      71, null, 67, null, 66, null, 64, null
    ],
    arpMidi: [
      76, 79, 83, 79, 76, 79, 83, 88,
      72, 76, 79, 76, 72, 76, 79, 84,
      74, 77, 81, 77, 74, 77, 81, 86,
      71, 74, 79, 74, 71, 74, 78, 83
    ],
    padChords: [
      [52, 55, 59],
      [48, 52, 55],
      [50, 53, 57],
      [47, 50, 54]
    ],
    kickSteps: [0, 6, 8, 14, 16, 22, 24, 30],
    snareSteps: [4, 12, 20, 28],
    hatSteps: [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30]
  },
  "boss-pulse": {
    bpm: 124,
    leadWave: "sawtooth",
    bassWave: "square",
    arpWave: "sawtooth",
    bassMidi: [
      33, 33, null, 33, 33, null, 36, 33,
      33, 33, null, 33, 40, null, 38, 36,
      34, 34, null, 34, 34, null, 38, 34,
      31, 31, null, 31, 36, null, 35, 33
    ],
    leadMidi: [
      69, null, 72, 71, 69, null, 64, null,
      69, null, 74, 72, 71, null, 67, null,
      65, null, 69, 67, 65, null, 62, null,
      64, null, 67, 65, 64, null, 59, null
    ],
    arpMidi: [
      81, 76, 72, 76, 81, 76, 72, 76,
      81, 76, 72, 76, 84, 79, 76, 79,
      77, 74, 70, 74, 77, 74, 70, 74,
      79, 74, 71, 74, 76, 72, 69, 72
    ],
    padChords: [
      [45, 52, 57],
      [45, 52, 60],
      [46, 53, 58],
      [43, 50, 55]
    ],
    kickSteps: [0, 3, 8, 11, 16, 19, 24, 27],
    snareSteps: [4, 12, 20, 28, 30],
    hatSteps: [1, 2, 5, 6, 9, 10, 13, 14, 17, 18, 21, 22, 25, 26, 29, 31]
  }
};

function loadInitialTrack(): TrackId {
  try {
    const saved = window.localStorage.getItem(TRACK_STORAGE_KEY);
    if (saved === "neon-vault" || saved === "8bit-arcade" || saved === "boss-pulse") {
      return saved;
    }
  } catch {
    // Ignore storage access errors.
  }
  return "neon-vault";
}

function loadInitialVolume(): number {
  try {
    const raw = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage access errors.
  }
  return 0.32;
}

function loadInitialPaused(): boolean {
  try {
    return window.localStorage.getItem(PAUSED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

class GamingSoundtrackEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isPlaying = false;
  private trackId: TrackId = loadInitialTrack();
  private volume = loadInitialVolume();
  private userPaused = loadInitialPaused();

  private schedulerTimer: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private lastBeatTime = 0;
  private listeners = new Set<(snap: AudioSnapshot) => void>();

  subscribe(listener: (snap: AudioSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSnapshot(): AudioSnapshot {
    return {
      isPlaying: this.isPlaying,
      trackId: this.trackId,
      volume: this.volume,
      userPaused: this.userPaused
    };
  }

  private emit() {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.18;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;
      this.freqData = new Uint8Array(
        new ArrayBuffer(this.analyser.frequencyBinCount)
      );

      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);

      // Pre-build reusable white-noise buffer for snare and hi-hats.
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.4);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    return this.ctx;
  }

  async play(explicitUserAction = true): Promise<boolean> {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;

    if (explicitUserAction) {
      this.userPaused = false;
      try {
        window.localStorage.setItem(PAUSED_STORAGE_KEY, "false");
      } catch {
        // Ignore storage errors.
      }
    }

    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }

    if (this.isPlaying) {
      this.emit();
      return true;
    }

    this.isPlaying = true;
    this.currentStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.05;
    this.lastBeatTime = ctx.currentTime;

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(
      Math.max(0.0001, this.masterGain.gain.value),
      now
    );
    this.masterGain.gain.linearRampToValueAtTime(this.volume, now + 0.35);

    this.schedulerTimer = window.setInterval(() => {
      this.scheduleAhead();
    }, 25);

    this.emit();
    return true;
  }

  pause(explicitUserAction = true) {
    if (explicitUserAction) {
      this.userPaused = true;
      try {
        window.localStorage.setItem(PAUSED_STORAGE_KEY, "true");
      } catch {
        // Ignore storage errors.
      }
    }

    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }

    this.isPlaying = false;

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(this.masterGain.gain.value, now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.14);
    }

    this.emit();
  }

  async toggle(): Promise<boolean> {
    if (this.isPlaying) {
      this.pause(true);
      return false;
    }
    return this.play(true);
  }

  setTrack(nextTrackId: TrackId) {
    this.trackId = nextTrackId;
    try {
      window.localStorage.setItem(TRACK_STORAGE_KEY, nextTrackId);
    } catch {
      // Ignore storage errors.
    }
    this.emit();
  }

  setVolume(nextVolume: number) {
    const clamped = Math.max(0, Math.min(1, nextVolume));
    this.volume = clamped;
    try {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
    } catch {
      // Ignore storage errors.
    }
    if (this.ctx && this.masterGain && this.isPlaying) {
      this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.04);
    }
    this.emit();
  }

  getEnergy(): AudioEnergy {
    if (!this.isPlaying || !this.analyser || !this.freqData || !this.ctx) {
      return { bass: 0, mid: 0, high: 0, beatPulse: 0, isPlaying: false };
    }

    this.analyser.getByteFrequencyData(this.freqData);
    const len = this.freqData.length;

    let bassSum = 0;
    const bassEnd = Math.max(1, Math.floor(len * 0.18));
    for (let i = 0; i < bassEnd; i += 1) {
      bassSum += this.freqData[i];
    }

    let midSum = 0;
    const midEnd = Math.max(bassEnd + 1, Math.floor(len * 0.55));
    for (let i = bassEnd; i < midEnd; i += 1) {
      midSum += this.freqData[i];
    }

    let highSum = 0;
    for (let i = midEnd; i < len; i += 1) {
      highSum += this.freqData[i];
    }

    const bass = Math.min(1, bassSum / (bassEnd * 220));
    const mid = Math.min(1, midSum / ((midEnd - bassEnd) * 185));
    const high = Math.min(1, highSum / (Math.max(1, len - midEnd) * 150));

    const pattern = TRACK_PATTERNS[this.trackId];
    const beatDuration = 60 / pattern.bpm;
    const elapsedSinceBeat = Math.max(0, this.ctx.currentTime - this.lastBeatTime);
    const beatPhase = (elapsedSinceBeat % beatDuration) / beatDuration;
    const beatPulse = Math.pow(Math.max(0, 1 - beatPhase * 1.4), 2);

    return {
      bass,
      mid,
      high,
      beatPulse,
      isPlaying: true
    };
  }

  private scheduleAhead() {
    if (!this.ctx || !this.isPlaying) return;
    const lookahead = 0.12;
    const pattern = TRACK_PATTERNS[this.trackId];
    const sixteenth = 60 / pattern.bpm / 4;

    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.currentStep, this.nextNoteTime, sixteenth, pattern);
      this.nextNoteTime += sixteenth;
      this.currentStep = (this.currentStep + 1) % 32;
    }
  }

  private scheduleStep(
    step: number,
    time: number,
    stepDur: number,
    pattern: TrackPattern
  ) {
    if (!this.ctx || !this.masterGain) return;

    if (step % 4 === 0) {
      this.lastBeatTime = time;
    }

    // Pad chords every 8 steps (half bar)
    if (step % 8 === 0) {
      const chordIdx = Math.floor(step / 8) % pattern.padChords.length;
      const chord = pattern.padChords[chordIdx];
      for (const midi of chord) {
        this.triggerPad(midiToFreq(midi), time, stepDur * 8.2);
      }
    }

    const bassNote = pattern.bassMidi[step];
    if (bassNote !== null) {
      this.triggerBass(
        midiToFreq(bassNote),
        time,
        stepDur * 1.35,
        pattern.bassWave
      );
    }

    const leadNote = pattern.leadMidi[step];
    if (leadNote !== null) {
      this.triggerLead(
        midiToFreq(leadNote),
        time,
        stepDur * 1.75,
        pattern.leadWave
      );
    }

    const arpNote = pattern.arpMidi[step];
    if (arpNote !== null) {
      this.triggerArp(
        midiToFreq(arpNote),
        time,
        stepDur * 0.72,
        pattern.arpWave
      );
    }

    if (pattern.kickSteps.includes(step)) {
      this.triggerKick(time);
    }
    if (pattern.snareSteps.includes(step)) {
      this.triggerSnare(time);
    }
    if (pattern.hatSteps.includes(step)) {
      this.triggerHat(time, step % 2 === 1 ? 0.055 : 0.085);
    }
  }

  private triggerKick(time: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

    gain.gain.setValueAtTime(0.58, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.21);
  }

  private triggerSnare(time: number) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(950, time);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.24, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noise.start(time);
    noise.stop(time + 0.17);

    // Subtle tonal body
    const body = this.ctx.createOscillator();
    const bodyGain = this.ctx.createGain();
    body.type = "triangle";
    body.frequency.setValueAtTime(195, time);
    body.frequency.exponentialRampToValueAtTime(95, time + 0.08);
    bodyGain.gain.setValueAtTime(0.2, time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);

    body.connect(bodyGain);
    bodyGain.connect(this.masterGain);
    body.start(time);
    body.stop(time + 0.1);
  }

  private triggerHat(time: number, peak: number) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(6500, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peak, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);
    noise.start(time);
    noise.stop(time + 0.06);
  }

  private triggerBass(
    freq: number,
    time: number,
    dur: number,
    wave: OscillatorType
  ) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, time);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(680, time);
    filter.frequency.exponentialRampToValueAtTime(220, time + dur);
    filter.Q.value = 3.2;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.28, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerLead(
    freq: number,
    time: number,
    dur: number,
    wave: OscillatorType
  ) {
    if (!this.ctx || !this.masterGain) return;
    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    oscA.type = wave;
    oscB.type = wave;
    oscA.frequency.setValueAtTime(freq, time);
    oscB.frequency.setValueAtTime(freq * 1.0045, time); // Warm chorus detune

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2800, time);
    filter.frequency.exponentialRampToValueAtTime(1100, time + dur);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.12, time + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + dur + 0.02);
    oscB.stop(time + dur + 0.02);
  }

  private triggerArp(
    freq: number,
    time: number,
    dur: number,
    wave: OscillatorType
  ) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, time);

    filter.type = "bandpass";
    filter.frequency.setValueAtTime(freq * 1.5, time);
    filter.Q.value = 1.4;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.075, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerPad(freq: number, time: number, dur: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, time);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(850, time);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.045, time + dur * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }
}

export const gamingAudio = new GamingSoundtrackEngine();

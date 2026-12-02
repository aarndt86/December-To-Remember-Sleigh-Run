// Festive Web Audio API Christmas Soundtrack + Sleigh Bell Effects (100% offline, muted by default)

let sharedCtx: AudioContext | null = null;
let masterMusicGain: GainNode | null = null;
let musicFilter: BiquadFilterNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctor();
    musicFilter = sharedCtx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 2800;
    musicFilter.Q.value = 0.7;

    masterMusicGain = sharedCtx.createGain();
    masterMusicGain.gain.value = 0.35;

    musicFilter.connect(masterMusicGain);
    masterMusicGain.connect(sharedCtx.destination);
  }
  return sharedCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  const length = Math.floor(ctx.sampleRate * 0.12);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buf;
  return buf;
}

// Note frequency helper (MIDI -> Hz)
function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Note name to MIDI lookup
const NOTE_MAP: Record<string, number> = {
  C3: 48, D3: 50, E3: 52, F3: 53, G3: 55, A3: 57, Bb3: 58, B3: 59,
  C4: 60, D4: 62, E4: 64, F4: 65, Fs4: 66, G4: 67, A4: 69, Bb4: 70, B4: 71,
  C5: 72, D5: 74, E5: 76, F5: 77, Fs5: 78, G5: 79, A5: 81, Bb5: 82, B5: 83,
  C6: 84,
};

interface NoteStep {
  n: string | null; // melody note or null rest
  d: number; // duration in beats
  c?: string[]; // optional warm accompaniment chord notes
  bell?: boolean; // subtle sleigh-bell shake on beat
}

export interface HolidayTrack {
  id: string;
  title: string;
  bpm: number;
  steps: NoteStep[];
}

export const HOLIDAY_TRACKS: HolidayTrack[] = [
  {
    id: 'jingle_bells',
    title: 'Jingle Bells',
    bpm: 132,
    steps: [
      { n: 'E5', d: 1, c: ['C4', 'G4'], bell: true },
      { n: 'E5', d: 1 },
      { n: 'E5', d: 2, bell: true },
      { n: 'E5', d: 1, c: ['C4', 'G4'], bell: true },
      { n: 'E5', d: 1 },
      { n: 'E5', d: 2, bell: true },
      { n: 'E5', d: 1, c: ['C4', 'G4'], bell: true },
      { n: 'G5', d: 1 },
      { n: 'C5', d: 1.5, c: ['C4', 'E4'], bell: true },
      { n: 'D5', d: 0.5 },
      { n: 'E5', d: 4, c: ['C4', 'G4'], bell: true },

      { n: 'F5', d: 1, c: ['F3', 'C4', 'A4'], bell: true },
      { n: 'F5', d: 1 },
      { n: 'F5', d: 1.5, bell: true },
      { n: 'F5', d: 0.5 },
      { n: 'F5', d: 1, c: ['C4', 'G4'], bell: true },
      { n: 'E5', d: 1 },
      { n: 'E5', d: 1, bell: true },
      { n: 'E5', d: 0.5 },
      { n: 'E5', d: 0.5 },
      { n: 'E5', d: 1, c: ['D4', 'G4'], bell: true },
      { n: 'D5', d: 1 },
      { n: 'D5', d: 1, bell: true },
      { n: 'E5', d: 1 },
      { n: 'D5', d: 2, c: ['G3', 'D4'], bell: true },
      { n: 'G5', d: 2, bell: true },

      { n: 'E5', d: 1, c: ['C4', 'G4'], bell: true },
      { n: 'E5', d: 1 },
      { n: 'E5', d: 2, bell: true },
      { n: 'E5', d: 1, c: ['C4', 'G4'], bell: true },
      { n: 'E5', d: 1 },
      { n: 'E5', d: 2, bell: true },
      { n: 'E5', d: 1, c: ['C4', 'G4'], bell: true },
      { n: 'G5', d: 1 },
      { n: 'C5', d: 1.5, bell: true },
      { n: 'D5', d: 0.5 },
      { n: 'E5', d: 4, c: ['C4', 'E4', 'G4'], bell: true },

      { n: 'F5', d: 1, c: ['F3', 'C4', 'A4'], bell: true },
      { n: 'F5', d: 1 },
      { n: 'F5', d: 1.5, bell: true },
      { n: 'F5', d: 0.5 },
      { n: 'F5', d: 1, c: ['C4', 'G4'], bell: true },
      { n: 'E5', d: 1 },
      { n: 'E5', d: 1, bell: true },
      { n: 'E5', d: 0.5 },
      { n: 'E5', d: 0.5 },
      { n: 'G5', d: 1, c: ['G3', 'D4', 'B4'], bell: true },
      { n: 'G5', d: 1 },
      { n: 'F5', d: 1, bell: true },
      { n: 'D5', d: 1 },
      { n: 'C5', d: 4, c: ['C4', 'E4', 'G4'], bell: true },
    ],
  },
  {
    id: 'deck_the_halls',
    title: 'Deck the Halls',
    bpm: 126,
    steps: [
      { n: 'C5', d: 1.5, c: ['F3', 'C4', 'A4'], bell: true },
      { n: 'Bb4', d: 0.5 },
      { n: 'A4', d: 1, bell: true },
      { n: 'G4', d: 1 },
      { n: 'F4', d: 1, c: ['F3', 'C4'], bell: true },
      { n: 'G4', d: 1 },
      { n: 'A4', d: 1, bell: true },
      { n: 'F4', d: 1 },
      { n: 'G4', d: 0.5, c: ['C4', 'G4'], bell: true },
      { n: 'A4', d: 0.5 },
      { n: 'Bb4', d: 0.5 },
      { n: 'G4', d: 0.5 },
      { n: 'A4', d: 1.5, c: ['F3', 'C4'], bell: true },
      { n: 'G4', d: 0.5 },
      { n: 'F4', d: 1, bell: true },
      { n: 'E4', d: 1 },
      { n: 'F4', d: 2, c: ['F3', 'A3', 'C4'], bell: true },
      { n: null, d: 2 },

      { n: 'G4', d: 1.5, c: ['C4', 'G4'], bell: true },
      { n: 'A4', d: 0.5 },
      { n: 'Bb4', d: 1, bell: true },
      { n: 'G4', d: 1 },
      { n: 'A4', d: 1.5, c: ['F3', 'C4'], bell: true },
      { n: 'Bb4', d: 0.5 },
      { n: 'C5', d: 1, bell: true },
      { n: 'G4', d: 1 },
      { n: 'A4', d: 0.5, c: ['D4', 'A4'], bell: true },
      { n: 'B4', d: 0.5 },
      { n: 'C5', d: 1 },
      { n: 'D5', d: 0.5, c: ['G3', 'D4'], bell: true },
      { n: 'E5', d: 0.5 },
      { n: 'F5', d: 1 },
      { n: 'E5', d: 1, c: ['C4', 'G4'], bell: true },
      { n: 'D5', d: 1 },
      { n: 'C5', d: 2, c: ['C4', 'E4', 'G4'], bell: true },
      { n: null, d: 2 },
    ],
  },
  {
    id: 'we_wish_you',
    title: 'We Wish You a Merry Christmas',
    bpm: 138,
    steps: [
      { n: 'D4', d: 1, bell: false },
      { n: 'G4', d: 1, c: ['G3', 'D4', 'B4'], bell: true },
      { n: 'G4', d: 0.5 },
      { n: 'A4', d: 0.5 },
      { n: 'G4', d: 0.5 },
      { n: 'Fs4', d: 0.5 },
      { n: 'E4', d: 1, c: ['C4', 'E4', 'G4'], bell: true },
      { n: 'E4', d: 1 },
      { n: 'E4', d: 1 },
      { n: 'A4', d: 1, c: ['A3', 'E4'], bell: true },
      { n: 'A4', d: 0.5 },
      { n: 'B4', d: 0.5 },
      { n: 'A4', d: 0.5 },
      { n: 'G4', d: 0.5 },
      { n: 'Fs4', d: 1, c: ['D4', 'A4'], bell: true },
      { n: 'D4', d: 1 },
      { n: 'D4', d: 1 },
      { n: 'B4', d: 1, c: ['G3', 'D4'], bell: true },
      { n: 'B4', d: 0.5 },
      { n: 'C5', d: 0.5 },
      { n: 'B4', d: 0.5 },
      { n: 'A4', d: 0.5 },
      { n: 'G4', d: 1, c: ['C4', 'E4'], bell: true },
      { n: 'E4', d: 1 },
      { n: 'D4', d: 0.5 },
      { n: 'D4', d: 0.5 },
      { n: 'E4', d: 1, c: ['C4', 'G4'], bell: true },
      { n: 'A4', d: 1, c: ['D4', 'Fs4'] },
      { n: 'Fs4', d: 1 },
      { n: 'G4', d: 3, c: ['G3', 'B3', 'D4'], bell: true },
    ],
  },
  {
    id: 'silent_night',
    title: 'Silent Night',
    bpm: 94,
    steps: [
      { n: 'G4', d: 1.5, c: ['C4', 'E4'] },
      { n: 'A4', d: 0.5 },
      { n: 'G4', d: 1 },
      { n: 'E4', d: 3, c: ['C4', 'G4'] },
      { n: 'G4', d: 1.5, c: ['C4', 'E4'] },
      { n: 'A4', d: 0.5 },
      { n: 'G4', d: 1 },
      { n: 'E4', d: 3, c: ['C4', 'G4'] },
      { n: 'D5', d: 2, c: ['G3', 'B3', 'D4'] },
      { n: 'D5', d: 1 },
      { n: 'B4', d: 3, c: ['G3', 'D4'] },
      { n: 'C5', d: 2, c: ['C4', 'E4', 'G4'] },
      { n: 'C5', d: 1 },
      { n: 'G4', d: 3, c: ['C4', 'E4'] },
      { n: 'A4', d: 2, c: ['F3', 'C4'] },
      { n: 'A4', d: 1 },
      { n: 'C5', d: 1.5, c: ['F3', 'A3', 'C4'] },
      { n: 'B4', d: 0.5 },
      { n: 'A4', d: 1 },
      { n: 'G4', d: 1.5, c: ['C4', 'E4'] },
      { n: 'A4', d: 0.5 },
      { n: 'G4', d: 1 },
      { n: 'E4', d: 3, c: ['C4', 'G4'] },
      { n: 'D5', d: 2, c: ['G3', 'D4'] },
      { n: 'D5', d: 1 },
      { n: 'F5', d: 1.5, c: ['G3', 'B3', 'D4'] },
      { n: 'D5', d: 0.5 },
      { n: 'B4', d: 1 },
      { n: 'C5', d: 3, c: ['C4', 'E4', 'G4'] },
      { n: 'E5', d: 3, c: ['C4', 'G4'] },
      { n: 'C5', d: 1.5, c: ['C4', 'E4'] },
      { n: 'G4', d: 0.5 },
      { n: 'E4', d: 1 },
      { n: 'G4', d: 1.5, c: ['G3', 'D4'] },
      { n: 'F4', d: 0.5 },
      { n: 'D4', d: 1 },
      { n: 'C4', d: 4, c: ['C3', 'G3', 'C4'] },
    ],
  },
];

function scheduleWarmCelesta(
  ctx: AudioContext,
  dest: AudioNode,
  hz: number,
  when: number,
  durSec: number,
  peak: number,
): void {
  // Fundamental sine + gentle octave harmonic = warm music-box / celesta tone
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g1 = ctx.createGain();
  const g2 = ctx.createGain();

  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(hz, when);
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(hz * 2, when);

  const release = Math.max(0.18, durSec * 1.15);
  g1.gain.setValueAtTime(0.0001, when);
  g1.gain.exponentialRampToValueAtTime(peak, when + 0.018);
  g1.gain.exponentialRampToValueAtTime(0.0001, when + release);

  g2.gain.setValueAtTime(0.0001, when);
  g2.gain.exponentialRampToValueAtTime(peak * 0.22, when + 0.012);
  g2.gain.exponentialRampToValueAtTime(0.0001, when + release * 0.65);

  osc1.connect(g1);
  osc2.connect(g2);
  g1.connect(dest);
  g2.connect(dest);

  osc1.start(when);
  osc2.start(when);
  osc1.stop(when + release + 0.05);
  osc2.stop(when + release + 0.05);
}

function scheduleWarmChord(
  ctx: AudioContext,
  dest: AudioNode,
  notes: string[],
  when: number,
  durSec: number,
): void {
  for (const name of notes) {
    const midi = NOTE_MAP[name];
    if (!midi) continue;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(midiToHz(midi), when);

    const len = Math.max(0.55, durSec * 1.8);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(0.045, when + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, when + len);

    osc.connect(g);
    g.connect(dest);
    osc.start(when);
    osc.stop(when + len + 0.05);
  }
}

function scheduleSleighShake(ctx: AudioContext, dest: AudioNode, when: number): void {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(6800, when);
  bp.Q.setValueAtTime(4.5, when);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(0.055, when + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.11);

  src.connect(bp);
  bp.connect(g);
  g.connect(dest);
  src.start(when);
  src.stop(when + 0.13);
}

// ====================================================
// SOUNDTRACK ENGINE (SINGLETON)
// ====================================================
type Listener = () => void;

class ChristmasSoundtrackEngine {
  private playing = false;
  private trackIndex = 0;
  private stepIndex = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private volume = 0.35;
  private listeners = new Set<Listener>();
  private blockedByAutoplay = false;

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  public isBlockedByAutoplay(): boolean {
    return this.blockedByAutoplay;
  }

  public getCurrentTrack(): HolidayTrack {
    return HOLIDAY_TRACKS[this.trackIndex % HOLIDAY_TRACKS.length];
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0.05, Math.min(1, vol));
    const ctx = getAudioContext();
    if (ctx && masterMusicGain) {
      masterMusicGain.gain.setTargetAtTime(this.volume, ctx.currentTime, 0.08);
    }
  }

  public duckBriefly(durationMs = 1600): void {
    if (!this.playing) return;
    const ctx = getAudioContext();
    if (!ctx || !masterMusicGain) return;
    const now = ctx.currentTime;
    masterMusicGain.gain.cancelScheduledValues(now);
    masterMusicGain.gain.setTargetAtTime(this.volume * 0.22, now, 0.06);
    masterMusicGain.gain.setTargetAtTime(this.volume, now + durationMs / 1000, 0.25);
  }

  public async unlockAndResume(): Promise<void> {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      await ctx.resume();
      this.blockedByAutoplay = ctx.state !== 'running';
      this.emit();
      if (this.playing && !this.timer && ctx.state === 'running') {
        this.scheduleNext();
      }
    } catch {
      this.blockedByAutoplay = true;
      this.emit();
    }
  }

  public start(volume?: number): void {
    if (volume !== undefined) this.volume = Math.max(0.05, Math.min(1, volume));
    const ctx = getAudioContext();
    if (!ctx) return;

    if (masterMusicGain) {
      masterMusicGain.gain.setTargetAtTime(this.volume, ctx.currentTime, 0.08);
    }

    if (this.playing) {
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          this.blockedByAutoplay = ctx.state !== 'running';
          if (ctx.state === 'running' && !this.timer) this.scheduleNext();
          this.emit();
        }).catch(() => {
          this.blockedByAutoplay = true;
          this.emit();
        });
      }
      return;
    }

    this.playing = true;
    ctx
      .resume()
      .then(() => {
        if (!this.playing) return;
        this.blockedByAutoplay = ctx.state !== 'running';
        this.emit();
        if (ctx.state === 'running') {
          this.scheduleNext();
        }
      })
      .catch(() => {
        this.blockedByAutoplay = true;
        this.emit();
      });

    // If already running synchronously, start immediately
    if (ctx.state === 'running' && !this.timer) {
      this.blockedByAutoplay = false;
      this.emit();
      this.scheduleNext();
    }
  }

  public stop(): void {
    this.playing = false;
    this.blockedByAutoplay = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.emit();
  }

  public nextTrack(): void {
    this.trackIndex = (this.trackIndex + 1) % HOLIDAY_TRACKS.length;
    this.stepIndex = 0;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.emit();
    if (this.playing) {
      this.scheduleNext();
    }
  }

  private scheduleNext(): void {
    if (!this.playing) return;
    const ctx = getAudioContext();
    if (!ctx || !musicFilter) return;

    if (ctx.state !== 'running') {
      this.blockedByAutoplay = true;
      this.emit();
      return;
    }

    const track = this.getCurrentTrack();
    const step = track.steps[this.stepIndex];
    const beatSec = 60 / track.bpm;
    const durSec = step.d * beatSec;
    const now = ctx.currentTime + 0.03;

    if (step.n && NOTE_MAP[step.n]) {
      scheduleWarmCelesta(ctx, musicFilter, midiToHz(NOTE_MAP[step.n]), now, durSec, 0.16);
    }
    if (step.c && step.c.length > 0) {
      scheduleWarmChord(ctx, musicFilter, step.c, now, durSec);
    }
    if (step.bell) {
      scheduleSleighShake(ctx, musicFilter, now);
    }

    this.stepIndex += 1;
    let pauseMs = Math.round(durSec * 1000);
    if (this.stepIndex >= track.steps.length) {
      this.stepIndex = 0;
      this.trackIndex = (this.trackIndex + 1) % HOLIDAY_TRACKS.length;
      pauseMs += 1100; // Gentle breath between carols
      this.emit();
    }

    this.timer = setTimeout(() => {
      this.timer = null;
      this.scheduleNext();
    }, pauseMs);
  }
}

export const christmasSoundtrack = new ChristmasSoundtrackEngine();

// ====================================================
// SLEIGH BELL CELEBRATION EFFECTS
// ====================================================
function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'triangle',
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + startOffset + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.05);
}

export function playSleighBells(kind: 'sale' | 'celebration' | 'door' = 'sale'): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  christmasSoundtrack.duckBriefly(kind === 'sale' ? 1200 : 2000);

  if (kind === 'sale') {
    playTone(ctx, 1046.5, 0, 0.22, 0.1, 'sine'); // C6
    playTone(ctx, 1318.5, 0.08, 0.26, 0.1, 'sine'); // E6
    playTone(ctx, 1568.0, 0.16, 0.4, 0.12, 'triangle'); // G6
  } else if (kind === 'door') {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => playTone(ctx, f, i * 0.11, 0.55, 0.11, 'sine'));
  } else {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568.0];
    notes.forEach((f, i) => playTone(ctx, f, i * 0.09, 0.5, 0.13, 'triangle'));
  }
}

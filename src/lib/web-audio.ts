/**
 * Synthétiseur d'ambiance céleste Web Audio API pour VINO Vœux.
 * Fonctionne sur 100% des navigateurs mobiles et ordinateurs (iOS Safari, Android Chrome, etc.)
 * S'active avec une pureté sonore parfaite, sans aucune requête réseau ni dépendance de fichier.
 */

let audioCtx: AudioContext | null = null;
let isPlaying = false;
let intervalId: NodeJS.Timeout | number | null = null;
let masterGain: GainNode | null = null;

// Progression sacrée et chaleureuse : Ré Maj - La Maj - Si min - Sol Maj
const CHORDS: number[][] = [
  [146.83, 220.0, 293.66, 369.99, 440.0], // D3, A3, D4, F#4, A4
  [138.59, 220.0, 277.18, 329.63, 440.0], // C#3, A3, C#4, E4, A4
  [123.47, 185.0, 246.94, 293.66, 369.99], // B2, F#3, B3, D4, F#4
  [98.0, 146.83, 196.0, 246.94, 293.66], // G2, D3, G3, B3, D4
];

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playChord(ctx: AudioContext, chord: number[], duration = 5.5) {
  if (!isPlaying || !masterGain) return;
  const targetGain = masterGain;
  const now = ctx.currentTime;

  chord.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const noteGain = ctx.createGain();

    osc.type = i === 0 ? "sine" : i % 2 === 0 ? "triangle" : "sine";
    // Léger detune pour un son doux et chaud d'église / orgue céleste
    osc.frequency.setValueAtTime(freq * (1 + (i - 2) * 0.0012), now);

    // Enveloppe d'attaque et de sustain très doux
    const baseVolume = 0.14 / (i + 1);
    noteGain.gain.setValueAtTime(0, now);
    noteGain.gain.linearRampToValueAtTime(baseVolume, now + 1.2);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(noteGain);
    noteGain.connect(targetGain);

    osc.start(now + i * 0.12);
    osc.stop(now + duration + 0.5);
  });

  // Cloche cristalline sur la tonique haute
  const bellOsc = ctx.createOscillator();
  const bellGain = ctx.createGain();
  bellOsc.type = "sine";
  bellOsc.frequency.setValueAtTime(chord[chord.length - 1] * 2, now);
  bellGain.gain.setValueAtTime(0.04, now);
  bellGain.gain.exponentialRampToValueAtTime(0.00001, now + 3.0);

  bellOsc.connect(bellGain);
  bellGain.connect(targetGain);
  bellOsc.start(now + 0.3);
  bellOsc.stop(now + 3.2);
}

export const WebAudioAmbience = {
  start(volume = 0.8): boolean {
    if (typeof window === "undefined") return false;
    try {
      const ctx = getAudioContext();
      if (!masterGain) {
        masterGain = ctx.createGain();
        masterGain.connect(ctx.destination);
      }
      masterGain.gain.setValueAtTime(volume, ctx.currentTime);

      if (isPlaying) return true;
      isPlaying = true;

      let chordIdx = 0;
      playChord(ctx, CHORDS[chordIdx], 5.0);

      if (intervalId) clearInterval(intervalId);
      intervalId = setInterval(() => {
        if (!isPlaying) return;
        chordIdx = (chordIdx + 1) % CHORDS.length;
        playChord(ctx, CHORDS[chordIdx], 5.0);
      }, 4800);

      return true;
    } catch (err) {
      console.warn("[web-audio] Impossible de démarrer Web Audio :", err);
      return false;
    }
  },

  pause() {
    isPlaying = false;
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    if (audioCtx && masterGain) {
      masterGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.2);
    }
  },

  resume(volume = 0.8) {
    if (isPlaying) return;
    this.start(volume);
  },

  setVolume(volume: number) {
    if (audioCtx && masterGain) {
      masterGain.gain.setTargetAtTime(volume, audioCtx.currentTime, 0.05);
    }
  },

  isActive(): boolean {
    return isPlaying;
  },
};

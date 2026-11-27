// Synthesized sound effects: plain WebAudio oscillators, no audio files, no
// network. The context is created on the first user gesture (browsers demand
// that); every call is guarded so a missing AudioContext never breaks the game.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
    } catch {
      context = null;
    }
    return context;
  }

  /** One tone: frequency slide from `from` to `to` over `seconds`. */
  function tone(from, to, seconds, type, gainValue, when = 0) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
      gain.gain.setValueAtTime(gainValue, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + seconds + 0.02);
    } catch {
      // Sound is garnish: never let it throw.
    }
  }

  /** A short burst of filtered noise, for thuds and flaps. */
  function noise(seconds, gainValue, low) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      const start = ctx.currentTime;
      const size = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < size; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = low;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainValue, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start(start);
    } catch {
      // Sound is garnish: never let it throw.
    }
  }

  return {
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    jump() {
      tone(320, 640, 0.14, 'sine', 0.12);
    },
    doubleJump() {
      tone(420, 840, 0.14, 'sine', 0.12);
    },
    pickup() {
      tone(880, 880, 0.07, 'triangle', 0.12);
      tone(1320, 1320, 0.09, 'triangle', 0.1, 0.07);
    },
    feather() {
      tone(660, 990, 0.1, 'sine', 0.1);
      tone(990, 1480, 0.12, 'sine', 0.09, 0.08);
    },
    pie() {
      tone(523, 523, 0.1, 'triangle', 0.12);
      tone(659, 659, 0.1, 'triangle', 0.12, 0.1);
      tone(784, 784, 0.16, 'triangle', 0.12, 0.2);
    },
    power() {
      tone(440, 440, 0.08, 'square', 0.07);
      tone(554, 554, 0.08, 'square', 0.07, 0.08);
      tone(659, 880, 0.14, 'square', 0.07, 0.16);
    },
    hit() {
      noise(0.22, 0.3, 500);
      tone(180, 60, 0.25, 'sawtooth', 0.16);
    },
    slip() {
      tone(500, 180, 0.3, 'sine', 0.12);
    },
    checkpoint() {
      tone(784, 784, 0.1, 'triangle', 0.12);
      tone(1046, 1046, 0.18, 'triangle', 0.12, 0.1);
    },
    nearMiss() {
      tone(1200, 1600, 0.08, 'sine', 0.07);
    },
    caught() {
      tone(392, 392, 0.2, 'sawtooth', 0.12);
      tone(311, 311, 0.2, 'sawtooth', 0.12, 0.2);
      tone(233, 110, 0.5, 'sawtooth', 0.14, 0.4);
    },
    escaped() {
      const notes = [523, 659, 784, 1046, 1318];
      notes.forEach((n, i) => tone(n, n, 0.16, 'triangle', 0.12, i * 0.12));
    },
  };
}

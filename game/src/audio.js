// Tiny WebAudio synth: no audio files, just oscillators shaped into a find chime, a miss
// buzz, a hint shimmer and a win arpeggio. Created lazily on the first user gesture so
// browsers never block it; every call is safe before that (it simply stays silent).

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      const Factory = window.AudioContext || window.webkitAudioContext;
      if (!Factory) return null;
      context = new Factory();
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function tone(freq, start, length, type, gain) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    const at = ctx.currentTime + start;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    amp.gain.setValueAtTime(gain, at);
    amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(amp).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    unlock() { ensure(); },
    find(streak) {
      const base = 660 + Math.min(streak, 8) * 55;
      tone(base, 0, 0.16, 'sine', 0.16);
      tone(base * 1.5, 0.07, 0.22, 'sine', 0.13);
    },
    miss() {
      tone(150, 0, 0.22, 'sawtooth', 0.07);
      tone(112, 0.05, 0.26, 'sawtooth', 0.06);
    },
    hint() {
      tone(1180, 0, 0.3, 'triangle', 0.08);
      tone(1560, 0.1, 0.34, 'triangle', 0.06);
    },
    win() {
      [523, 659, 784, 1046].forEach((freq, i) => tone(freq, i * 0.11, 0.34, 'triangle', 0.14));
    },
    lose() {
      [392, 330, 262].forEach((freq, i) => tone(freq, i * 0.16, 0.34, 'triangle', 0.11));
    },
    click() { tone(880, 0, 0.06, 'sine', 0.05); },
  };
}

// The big screen's sound, made on the spot with Web Audio: no files to download.
// One instrument, a plucked string, tuned to five notes (Sa Re Ga Pa Dha: the raga Bhoopali, on D),
// so every sound in the game belongs to one small tune. Reasons for each sound: docs/DESIGN.md.
const SCALE = [0, 2, 4, 7, 9]; // semitones above Sa
const hz = (step) => 293.66 * 2 ** ((SCALE[((step % 5) + 5) % 5] + 12 * Math.floor(step / 5)) / 12);

export function createSound() {
  const ac = new AudioContext();
  const out = ac.createGain();
  out.gain.value = 0.5;
  const squash = ac.createDynamicsCompressor(); // several plucks together must not clip
  out.connect(squash).connect(ac.destination);

  // one plucked string: a bright start that dulls and dies away
  function pluck(freq, at = 0, { loud = 0.5, ring = 0.9 } = {}) {
    const t = ac.currentTime + at;
    const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = freq;
    o2.type = 'triangle'; o2.frequency.value = freq * 2.003;
    f.type = 'lowpass'; f.Q.value = 2;
    f.frequency.setValueAtTime(freq * 9, t); f.frequency.exponentialRampToValueAtTime(freq * 1.4, t + ring * 0.6);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0008, t + ring);
    o.connect(f); o2.connect(f); f.connect(g).connect(out);
    o.start(t); o2.start(t); o.stop(t + ring + 0.05); o2.stop(t + ring + 0.05);
  }
  // a hand on wood: low, short, final
  function knock(at = 0, loud = 0.9) {
    const t = ac.currentTime + at;
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(190, t); o.frequency.exponentialRampToValueAtTime(62, t + 0.14);
    g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.3);
  }
  return {
    hello() { pluck(hz(0), 0); pluck(hz(2), 0.12); pluck(hz(5), 0.24, { ring: 1.4 }); },
    // someone joined: one note, a step higher for each person, so a room filling up climbs the scale
    join(count) { pluck(hz(count - 1), 0, { loud: 0.4 }); },
    // the lock: one string sliding up a fifth in a third of a second, and a soft hand on wood where it lands
    lock() {
      const t = ac.currentTime, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(hz(0), t); o.frequency.exponentialRampToValueAtTime(hz(3), t + 0.3);
      f.type = 'lowpass'; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.3);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.28, t + 0.05); g.gain.setValueAtTime(0.28, t + 0.28); g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + 0.45);
      knock(0.3, 0.45);
    },
    // the reveal, as the flower finishes opening: one quick note per point, the last left to ring. A miss steps down twice.
    // Dead centre: the run carries on up another octave.
    reveal(points, betWon, centre) {
      if (points) {
        const run = { 2: [0, 2], 3: [0, 2, 4], 4: [0, 2, 4, 5] }[points] || [0];
        if (centre) run.push(7, 9, 10);
        const gap = 0.075, end = run.length * gap;
        run.forEach((s, i) => pluck(hz(s + 5), i * gap, { loud: 0.5, ring: i === run.length - 1 ? 1.6 : 0.5 }));
        if (points === 4) { pluck(hz(5), end, { loud: 0.3, ring: 1.8 }); pluck(hz(7), end, { loud: 0.3, ring: 1.8 }); }
      } else {
        pluck(hz(2), 0, { ring: 0.4 }); pluck(hz(0), 0.14, { loud: 0.4, ring: 0.7 });
      }
      if (betWon) pluck(hz(12), 0.6, { loud: 0.35, ring: 0.6 }); // the other team's point: one high note of its own, after
    },
    over() { [0, 2, 4, 5, 7, 9, 10].forEach((s, i) => pluck(hz(s), i * 0.11, { ring: i === 6 ? 2.4 : 0.6 })); knock(0.66, 0.5); },
  };
}

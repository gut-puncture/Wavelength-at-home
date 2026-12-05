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
  let roll = null;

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
  function stopRoll() {
    if (!roll) return;
    const t = ac.currentTime;
    roll.g.gain.cancelScheduledValues(t); roll.g.gain.setTargetAtTime(0, t, 0.015);
    roll.o.stop(t + 0.1); roll.l.stop(t + 0.1);
    roll = null;
  }

  return {
    hello() { pluck(hz(0), 0); pluck(hz(2), 0.12); pluck(hz(5), 0.24, { ring: 1.4 }); },
    // someone joined: one note, a step higher for each person, so a room filling up climbs the scale
    join(count) { pluck(hz(count - 1), 0, { loud: 0.4 }); },
    // the hold: one string bowed, rising a fifth and trembling faster until the lock; cut off the moment anyone objects
    roll(ms) {
      stopRoll();
      const secs = Math.max(0.1, ms / 1000), t = ac.currentTime;
      const o = ac.createOscillator(), l = ac.createOscillator(), depth = ac.createGain(), g = ac.createGain(), f = ac.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(hz(-5), t); o.frequency.exponentialRampToValueAtTime(hz(-2), t + secs);
      f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2600, t + secs);
      l.frequency.setValueAtTime(7, t); l.frequency.linearRampToValueAtTime(19, t + secs);
      depth.gain.value = 0.12;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.08); g.gain.linearRampToValueAtTime(0.3, t + secs);
      l.connect(depth).connect(g.gain);
      o.connect(f).connect(g).connect(out);
      o.start(t); l.start(t); o.stop(t + secs + 0.02); l.stop(t + secs + 0.02);
      roll = { o, l, g };
      o.onended = () => { if (roll && roll.o === o) roll = null; };
    },
    rollStop: stopRoll,
    lock() { stopRoll(); knock(); pluck(hz(-5), 0.01, { loud: 0.35, ring: 0.5 }); },
    // the reveal: one note per point, climbing, the last one left to ring. A miss walks down two notes and slumps.
    reveal(points, betWon) {
      stopRoll();
      if (points) {
        const run = { 2: [0, 2], 3: [0, 2, 4], 4: [0, 2, 4, 5] }[points] || [0];
        run.forEach((s, i) => pluck(hz(s + 5), 0.3 + i * 0.13, { loud: 0.5, ring: i === run.length - 1 ? 1.8 : 0.7 }));
        if (points === 4) { pluck(hz(5), 0.3 + run.length * 0.13, { loud: 0.3, ring: 2.2 }); pluck(hz(7), 0.3 + run.length * 0.13, { loud: 0.3, ring: 2.2 }); }
      } else {
        pluck(hz(2), 0.3, { ring: 0.5 }); pluck(hz(1), 0.52, { ring: 0.5 });
        const t = ac.currentTime + 0.76, o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(hz(0), t); o.frequency.exponentialRampToValueAtTime(hz(0) * 0.7, t + 0.7);
        g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);
        o.connect(g).connect(out); o.start(t); o.stop(t + 0.85);
      }
      if (betWon) pluck(hz(12), 1.25, { loud: 0.35, ring: 0.6 }); // the other team's point: one high note of its own, after
    },
    over() { [0, 2, 4, 5, 7, 9, 10].forEach((s, i) => pluck(hz(s), i * 0.11, { ring: i === 6 ? 2.4 : 0.6 })); knock(0.66, 0.5); },
  };
}

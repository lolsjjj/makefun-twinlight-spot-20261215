// A small seeded random number generator (mulberry32) plus the few shuffles and picks the
// scene builders and the difference engine need. The same seed always builds the same
// scene and hides the same differences, which is what makes screenshots repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A float in [low, high). */
export function range(random, low, high) {
  return low + random() * (high - low);
}

/** An integer in [low, high], both ends included. */
export function intRange(random, low, high) {
  return low + Math.floor(random() * (high - low + 1));
}

/** One element of `list`, chosen by the seeded random. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** A shuffled copy of `list`; the original is left alone. */
export function shuffled(random, list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const held = copy[i];
    copy[i] = copy[j];
    copy[j] = held;
  }
  return copy;
}

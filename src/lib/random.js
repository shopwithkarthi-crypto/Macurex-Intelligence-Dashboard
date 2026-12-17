// Deterministic pseudo-random helpers so demo data is stable across reloads
// but responds to every filter combination.

export function hashStr(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function mulberry32(seed) {
  let a = seed >>> 0
  return function () {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Seeded generator with a few conveniences. */
export function seeded(key) {
  const r = mulberry32(hashStr(String(key)))
  return {
    next: r,
    /** value in [min, max) */
    range: (min, max) => min + r() * (max - min),
    /** multiplicative noise around 1, +/- amp */
    jitter: (amp) => 1 + (r() * 2 - 1) * amp,
    int: (min, max) => Math.floor(min + r() * (max - min + 1)),
    pick: (arr) => arr[Math.floor(r() * arr.length)],
  }
}

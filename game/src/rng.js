// Deterministic seeded random generator (mulberry32) so screenshot scenes
// and test runs are reproducible from a seed in the URL.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return {
    next() {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(lo, hi) { return lo + this.next() * (hi - lo); },
    int(lo, hi) { return Math.floor(this.range(lo, hi + 1)); },
    pick(list) { return list[Math.floor(this.next() * list.length)]; },
    chance(p) { return this.next() < p; },
    angle() { return this.next() * Math.PI * 2; },
  };
}

export function seedFromUrl() {
  const q = new URLSearchParams(location.search);
  const raw = q.get('seed');
  const n = raw === null ? NaN : Number(raw);
  return Number.isFinite(n) ? (n >>> 0) : 20261202;
}

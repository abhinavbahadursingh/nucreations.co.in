export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Linear 0..1 position of t between a and b. */
export const rm = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
/** Smoothstep. */
export const ss = (t: number, a: number, b: number) => { const x = rm(t, a, b); return x * x * (3 - 2 * x); };
export const outCubic = (x: number) => 1 - (1 - x) ** 3;
export const outBack = (x: number) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
/** Keyframed number tuple over the journey, eased between keys. */
export function track(keys: [number, ...number[]][], linear = false) {
  const n = keys[0].length - 1;
  const out = new Array<number>(n).fill(0);
  return (t: number) => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1];
    const k = linear ? rm(t, a[0], b[0]) : ss(t, a[0], b[0]);
    for (let j = 0; j < n; j++) out[j] = lerp(a[j + 1], b[j + 1], k);
    return out;
  };
}
/** Keyframed colour (linear RGB) over the journey. */
export function hexTrack(keys: [number, string][]) {
  const lin = (h: string, i: number) => { const c = parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  return track(keys.map(([t, h]) => [t, lin(h, 0), lin(h, 1), lin(h, 2)] as [number, ...number[]]));
}

import * as THREE from "three";
import { brand, copy, flavours } from "@/config/site";
import { rng } from "@/lib/math";

export const defaultLook = { pack: "#E4608F", accent: "#193751", light: "#FFF6E4" };
const CREAM = "#FBEFD8";
/** One wrap-around label: front artwork in the middle, back artwork across the join. */
const W = 2600, H = 1020;

const fontVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "sans-serif";

/** Flat, screen-printed makhana for the pack artwork. */
function printPuff(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, seed: number) {
  const q = rng(seed);
  const P = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * Math.PI * 2, k = r * (0.9 + q() * 0.17); return [cx + Math.cos(a) * k, cy + Math.sin(a) * k]; });
  const path = () => {
    x.beginPath();
    P.forEach((p, i) => { const n = P[(i + 1) % 11], mx = (p[0] + n[0]) / 2, my = (p[1] + n[1]) / 2; if (!i) { const l = P[10]; x.moveTo((l[0] + p[0]) / 2, (l[1] + p[1]) / 2); } x.quadraticCurveTo(p[0], p[1], mx, my); });
    x.closePath();
  };
  path(); x.fillStyle = CREAM; x.fill();
  x.save(); path(); x.clip();
  x.fillStyle = "#EBCFA2"; x.beginPath(); x.ellipse(cx + r * 0.3, cy + r * 0.62, r * 1.05, r * 0.62, -0.4, 0, 7); x.fill();
  x.fillStyle = CREAM; x.beginPath(); x.ellipse(cx - r * 0.12, cy + r * 0.12, r * 0.86, r * 0.68, -0.4, 0, 7); x.fill();
  x.fillStyle = "#8C4425";
  for (let i = 0; i < 11; i++) { const a = q() * 6.28, d = Math.sqrt(q()) * r * 0.85; x.beginPath(); x.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r * (0.025 + q() * 0.06), r * (0.02 + q() * 0.03), q() * 3, 0, 7); x.fill(); }
  x.beginPath(); x.ellipse(cx + r * 0.55, cy - r * 0.5, r * 0.24, r * 0.14, 0.8, 0, 7); x.fill();
  x.restore();
}

function draw(i: number) {
  const f = flavours[i];
  const look = f ?? defaultLook;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  const disp = fontVar("--font-modak"), body = fontVar("--font-anek");
  x.fillStyle = look.pack; x.fillRect(0, 0, W, H);

  // pond ripples rising from the base; whole waves only, so the label joins up behind
  const TAU = Math.PI * 2, wave = (y: number, amp: number, ph: number) => { for (let k = 0; k <= W; k += 13) x.lineTo(k, y + Math.sin((k / W) * TAU * 4 + ph) * amp + Math.sin((k / W) * TAU * 9 + ph) * amp * 0.25); };
  x.fillStyle = look.accent; x.beginPath(); x.moveTo(0, H); wave(745, 16, 0.6); x.lineTo(W, H); x.fill();
  x.strokeStyle = look.pack; x.globalAlpha = 0.5; x.lineWidth = 4;
  for (let k = 1; k < 7; k++) { x.beginPath(); wave(745 + k * 38, 14, 0.6 + k * 0.5); x.stroke(); }
  x.globalAlpha = 1;

  x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillStyle = CREAM;
  const fit = (t: string, font: (s: number) => string, size: number, max: number) => { x.font = font(size); const w = x.measureText(t).width; if (w > max) x.font = font((size * max) / w); };
  const m = W / 2;
  fit(brand.name, (s) => `${s}px ${disp}`, 66, 460); x.fillText(brand.name, m, 146);
  fit("Makhana", (s) => `${s}px ${disp}`, 215, 660); x.fillText("Makhana", m, 330);
  const P: [number, number, number][] = [[-205, 690, 92], [205, 694, 98], [0, 714, 116], [-108, 566, 92], [104, 560, 96], [0, 440, 74], [-262, 556, 46], [264, 548, 42], [186, 440, 33], [-186, 446, 36]];
  P.forEach(([a, b, r], k) => printPuff(x, m + a, b, r, k * 7 + 5));
  const tag = f ? f.name : copy.product.soon;
  fit(tag, (s) => `700 ${s}px ${body}`, 42, 500);
  const w = x.measureText(tag).width + 66;
  x.fillStyle = CREAM; x.beginPath(); x.roundRect(m - w / 2, 866, w, 76, 38); x.fill();
  x.fillStyle = look.accent; x.fillText(tag, m, 919);

  for (const b of [0, W]) {
    x.fillStyle = CREAM; x.font = `128px ${disp}`; x.fillText("From pond", b, 270); x.fillText("to pop.", b, 392);
    x.font = `500 36px ${body}`;
    ["Makhana starts as a dark seed", "in a still pond. Add heat,", "wait, and it pops."].forEach((l, k) => x.fillText(l, b, 478 + k * 48));
    x.font = `600 36px ${body}`; x.fillText(brand.domain, b, 912);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

const cache = new Map<number, THREE.Texture>();
export function label(i: number) {
  if (!cache.has(i)) cache.set(i, draw(i));
  return cache.get(i)!;
}

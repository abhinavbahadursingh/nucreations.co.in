import * as THREE from "three";
import { brand, copy, flavours } from "@/config/site";
import { rng } from "@/lib/math";

export const defaultLook = { pouch: "#E4608F", accent: "#193751", light: "#FFF6E4" };
const CREAM = "#FBEFD8";
const W = 1024, H = 1490;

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

function draw(face: "front" | "back", i: number) {
  const f = flavours[i];
  const look = f ?? defaultLook;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  const disp = fontVar("--font-modak"), body = fontVar("--font-anek");
  x.fillStyle = look.pouch; x.fillRect(0, 0, W, H);

  // pond ripples rising from the base
  x.save(); x.fillStyle = look.accent;
  x.beginPath(); x.moveTo(0, H);
  const wave = (y: number, amp: number, ph: number) => { for (let k = 0; k <= W; k += 16) x.lineTo(k, y + Math.sin(k / 118 + ph) * amp + Math.sin(k / 53 + ph) * amp * 0.25); };
  x.lineTo(0, 1090); wave(1090, 20, 0.6); x.lineTo(W, H); x.fill();
  x.strokeStyle = look.pouch; x.globalAlpha = 0.55; x.lineWidth = 5;
  for (let k = 1; k < 7; k++) { x.beginPath(); const y = 1090 + k * 46; x.moveTo(0, y + Math.sin(0.6 + k * 0.5) * 18); wave(y, 18, 0.6 + k * 0.5); x.stroke(); }
  x.restore();

  // sealed top
  x.fillStyle = "rgba(0,0,0,.07)"; x.fillRect(0, 0, W, 118);
  x.strokeStyle = "rgba(255,255,255,.16)"; x.lineWidth = 3;
  for (let y = 14; y < 112; y += 12) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }

  x.textAlign = "center"; x.textBaseline = "alphabetic";
  const fit = (t: string, font: (s: number) => string, size: number, max: number) => { x.font = font(size); const w = x.measureText(t).width; if (w > max) x.font = font((size * max) / w); };
  x.fillStyle = CREAM;
  if (face === "front") {
    fit(brand.name, (s) => `${s}px ${disp}`, 74, 640); x.fillText(brand.name, W / 2, 238);
    fit("Makhana", (s) => `${s}px ${disp}`, 260, 830); x.fillText("Makhana", W / 2, 470);
    x.font = `600 45px ${body}`; x.fillText("Popped lotus seeds", W / 2, 540);
    const P: [number, number, number][] = [[250, 1010, 120], [775, 1015, 130], [512, 1040, 150], [375, 850, 122], [648, 842, 128], [512, 690, 100], [160, 860, 62], [868, 838, 56], [772, 690, 44], [268, 700, 48]];
    P.forEach(([a, b, r], k) => printPuff(x, a, b, r, k * 7 + 5));
    const tag = f ? f.name : copy.product.soon;
    fit(tag, (s) => `700 ${s}px ${body}`, 52, 620);
    const w = x.measureText(tag).width + 84;
    x.fillStyle = CREAM; x.beginPath(); x.roundRect(W / 2 - w / 2, 1240, w, 96, 48); x.fill();
    x.fillStyle = look.accent; x.fillText(tag, W / 2, 1306);
  } else {
    fit("From pond", (s) => `${s}px ${disp}`, 170, 760); x.fillText("From pond", W / 2, 420); x.fillText("to pop.", W / 2, 580);
    x.font = `500 44px ${body}`;
    ["Makhana starts as a dark seed", "in a still pond. Add heat,", "wait, and it pops."].forEach((l, k) => x.fillText(l, W / 2, 700 + k * 58));
    printPuff(x, W / 2, 965, 92, 3);
    x.font = `600 42px ${body}`; x.fillText(brand.domain, W / 2, 1300);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

const cache = new Map<string, THREE.Texture>();
export function label(face: "front" | "back", i: number) {
  const k = face + i;
  if (!cache.has(k)) cache.set(k, draw(face, i));
  return cache.get(k)!;
}

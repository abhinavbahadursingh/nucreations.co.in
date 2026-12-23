import * as THREE from "three";
import { hexTrack, track } from "@/lib/math";

/** The journey runs straight down: pond at the top, bowl at the bottom. */
export const SEED = new THREE.Vector3(0, -12, 0);
export const BED = -16;
export const WHY_Y = [-21, -30, -39, -48];
export const ABOUT_Y = -57;
export const BOWL_Y = -67;

export const inkHold = 0.7; // share of a section spent "holding" before it scrolls off

const w = (k: number) => 4 + (0.7 * k) / 3;

type Key = { t: number; look: [number, number, number]; off: [number, number, number]; pm: number; land: [number, number]; port: [number, number]; lin?: boolean };
/** look = point of interest, off = camera offset from it, pm = distance multiplier on phones, land/port = where the subject sits on screen (0 = centre). */
export const KEYS: Key[] = [
  { t: 0, look: [0, 0.75, 0], off: [0, 1.05, 8.6], pm: 1.12, land: [0.21, -0.2], port: [0.02, -0.17] },
  { t: 0.5, look: [0, 0.6, 0], off: [0, 1.0, 7.4], pm: 1.12, land: [0.19, -0.14], port: [0.02, -0.12] },
  { t: 1, look: [0, -3.4, 0], off: [0, -0.4, 7.4], pm: 1.1, land: [0.16, 0], port: [0, 0.08] },
  { t: 1.65, look: [0, -12.4, 0], off: [0, 1.5, 7.2], pm: 1.1, land: [0.17, 0.02], port: [0, 0.2] },
  { t: 2.02, look: [0, -12, 0], off: [0, 0.15, 3.6], pm: 1.5, land: [0.14, 0], port: [0, 0.1] },
  { t: 2.3, look: [0, -12, 0], off: [0, 0, 2.55], pm: 1.75, land: [0.13, 0], port: [0, 0.1] },
  { t: 2.41, look: [0, -12, 0], off: [0, 0, 2.7], pm: 1.75, land: [0.13, 0], port: [0, 0.1] },
  { t: 2.56, look: [0, -12, 0], off: [0, 0.1, 5.4], pm: 1.5, land: [0.15, 0], port: [0, 0.1] },
  { t: 2.7, look: [0, -12, 0], off: [0, 0.2, 5.9], pm: 1.5, land: [0.15, 0], port: [0, 0.1] },
  { t: 3.0, look: [0, -11.9, 0], off: [0, 0.6, 8.8], pm: 1.5, land: [0.2, 0], port: [0, 0.17] },
  { t: 3.7, look: [0, -12, 0], off: [0, 0.5, 8.2], pm: 1.58, land: [0.2, 0], port: [0, 0.18] },
  { t: 4, look: [0, WHY_Y[0], 0], off: [0, 0.8, 7.2], pm: 1.75, land: [0.21, 0], port: [0, 0.14], lin: true },
  { t: w(1), look: [0, WHY_Y[1], 0], off: [0, 0.5, 7.2], pm: 1.75, land: [-0.21, 0], port: [0, 0.14], lin: true },
  { t: w(2), look: [0, WHY_Y[2], 0], off: [0, 2.3, 7.0], pm: 1.7, land: [0.21, 0], port: [0, 0.14], lin: true },
  { t: w(3), look: [0, WHY_Y[3], 0], off: [0, 2.9, 6.9], pm: 1.7, land: [-0.21, 0], port: [0, 0.14] },
  { t: 5, look: [0, ABOUT_Y, 0], off: [0, 0.9, 7.4], pm: 1.3, land: [0.23, -0.05], port: [0, 0.2] },
  { t: 5.7, look: [0, ABOUT_Y, 0], off: [0, 0.9, 6.9], pm: 1.3, land: [0.23, -0.05], port: [0, 0.2] },
  { t: 6, look: [0, BOWL_Y + 0.75, 0], off: [0, 3.1, 8.4], pm: 1.7, land: [0.2, -0.04], port: [0, -0.24] },
];

/* Colours of the journey: dawn, underwater, roasting glow, cream. */
export const colTop = hexTrack([[0, "#9CC0AE"], [0.6, "#8FBBA9"], [0.72, "#3F917C"], [0.95, "#348370"], [1.3, "#1F6253"], [1.8, "#0C3129"], [2.12, "#160B07"], [2.36, "#2A0F06"], [2.45, "#F3B566"], [2.62, "#F2C27E"], [3.05, "#F5E3C2"], [4, "#F6E7CB"], [4.23, "#F1DDC4"], [4.47, "#F4DDB4"], [4.7, "#EFD3BD"], [5, "#FBF1DE"], [6, "#F8E9CD"]]);
export const colBot = hexTrack([[0, "#F6D3BE"], [0.6, "#8FBBA9"], [0.72, "#1C6152"], [0.95, "#17574A"], [1.3, "#0D3A30"], [1.8, "#061B16"], [2.12, "#0B0504"], [2.36, "#170804"], [2.45, "#E08A3A"], [2.62, "#E9A75C"], [3.05, "#EBCFA3"], [4, "#ECD4AE"], [4.23, "#E6C6A6"], [4.47, "#E7C48E"], [4.7, "#DDB096"], [5, "#F3E0C0"], [6, "#EDD3A8"]]);
export const colFog = hexTrack([[0, "#EBCDBB"], [0.6, "#C5CDB9"], [0.72, "#256F5F"], [0.95, "#22695A"], [1.3, "#134A3E"], [1.8, "#08251F"], [2.12, "#120906"], [2.4, "#1D0B05"], [2.5, "#EBB06A"], [3.05, "#F0DAB4"], [6, "#F2DFBC"]]);
/** sky, rays, glow */
export const mixes = track([[0, 1, 0, 0], [0.64, 1, 0, 0], [0.72, 0, 0.8, 0], [1.3, 0, 1, 0], [1.75, 0, 0.45, 0], [2.05, 0, 0, 0.08], [2.36, 0, 0, 1], [2.43, 0, 0, 1.5], [2.6, 0, 0, 0.5], [3.1, 0, 0, 0.35], [6, 0, 0, 0.35]]);
export const fogDen = track([[0, 0.022], [0.62, 0.03], [0.74, 0.085], [1.6, 0.075], [2, 0.02], [2.5, 0], [6, 0]]);
export const colGlow = hexTrack([[0, "#FFFFFF"], [2.0, "#5C1C08"], [2.36, "#8E2C08"], [2.43, "#FFD9A0"], [2.6, "#FFE3B4"], [3.1, "#FFF6E4"], [6, "#FFF8EA"]]);

/* Lights: key colour + intensity, rim colour + intensity, environment. */
export const colKey = hexTrack([[0, "#FFD9C0"], [0.8, "#FFE4D2"], [1, "#9FE0CC"], [1.8, "#A9DCCB"], [2.1, "#FFB37A"], [2.4, "#FF9A52"], [2.55, "#FFE2BC"], [3.1, "#FFF1DE"], [6, "#FFF3E2"]]);
export const colRim = hexTrack([[0, "#F6A9BE"], [1, "#4FA58F"], [2, "#7FC4B2"], [2.3, "#FF5A1E"], [2.6, "#FFAA5C"], [3.1, "#FFD2C4"], [6, "#FFD6C2"]]);
export const power = track([[0, 3.0, 2.0, 0.95], [0.9, 2.0, 1.4, 0.4], [1.2, 1.7, 1.2, 0.26], [1.8, 1.6, 1.4, 0.2], [2.1, 1.6, 2.2, 0.16], [2.36, 0.9, 3.0, 0.1], [2.45, 2.6, 2.4, 0.55], [2.7, 2.8, 1.6, 0.8], [3.1, 2.9, 1.0, 0.9], [6, 2.9, 0.9, 0.9]]);

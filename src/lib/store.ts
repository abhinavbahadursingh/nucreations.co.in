/** Mutable state shared by the DOM and the 3D scene. Read every frame, so it is deliberately not React state. */
export type Quality = {
  tier: "low" | "high";
  burst: number; floaters: number; bowl: number;
  loDetail: number; hiDetail: number; noise: number;
  dpr: number; reflect: number; shadow: number; post: boolean;
};

export const S = {
  /** Journey position: section index + progress. 0 hero … 6 contact. */
  t: 0,
  target: 0,
  /** Scroll past the start of the last section, as a fraction of the viewport. */
  over: 0,
  mx: 0, my: 0, // pointer, -1..1
  px: 0, py: 0, // pointer, smoothed
  pointerSeen: false,
  /** True for the one hidden frame that compiles every shader. */
  warm: false,
  ready: false,
  reveal: 0, // 0..1 after the loader pops
  flavour: 0,
  yaw: 0, yawV: 0, dragging: false,
  flick: null as null | { x: number; y: number; dx: number; dy: number; tap: boolean },
};

export function pickQuality(): Quality {
  const forced = new URLSearchParams(location.search).get("q");
  const nav = navigator as Navigator & { deviceMemory?: number };
  const small = Math.min(innerWidth, innerHeight) < 640 || matchMedia("(pointer: coarse)").matches;
  const weak = (nav.deviceMemory ?? 8) <= 4 || (nav.hardwareConcurrency ?? 8) <= 4;
  const low = forced ? forced === "low" : small || weak;
  return low
    ? { tier: "low", burst: 170, floaters: 13, bowl: 48, loDetail: 6, hiDetail: 22, noise: 32, dpr: 1.5, reflect: 256, shadow: 512, post: false }
    : { tier: "high", burst: 420, floaters: 26, bowl: 120, loDetail: 10, hiDetail: 40, noise: 48, dpr: 1.75, reflect: 640, shadow: 2048, post: true };
}

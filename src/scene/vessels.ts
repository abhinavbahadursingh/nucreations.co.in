import * as THREE from "three";

const v = (a: [number, number][]) => a.map(([x, y]) => new THREE.Vector2(x, y));
/** Smooth a rough profile into a lathe. */
export function lathe(points: [number, number][], seg = 64, div = 60) {
  const c = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal");
  return new THREE.LatheGeometry(c.getPoints(div).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), seg);
}
/** Snack bowl: closed, thick-walled profile (outside then inside). Rim radius about 2. */
export const BOWL_OUT: [number, number][] = [[0, 0.02], [0.72, 0.02], [0.8, 0.0], [0.84, 0.1], [1.28, 0.3], [1.72, 0.72], [1.95, 1.2], [2.0, 1.34]];
export const BOWL_IN: [number, number][] = [[2.0, 1.34], [1.965, 1.4], [1.9, 1.36], [1.82, 1.12], [1.58, 0.68], [1.15, 0.33], [0.6, 0.19], [0, 0.16]];
/** Few-sided copy of the bowl for the physics engine. */
export function bowlCollider() {
  const g = new THREE.LatheGeometry(v([...BOWL_OUT, ...BOWL_IN.slice(1)]), 28);
  return { vertices: new Float32Array(g.attributes.position.array), indices: new Uint32Array(g.index!.array) };
}

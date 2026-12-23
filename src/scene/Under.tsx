"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";
import { S } from "@/lib/store";
import type { Quality } from "@/lib/store";
import { rng, ss, track } from "@/lib/math";
import { G, M } from "./assets";
import { OUT } from "./glsl";
import { BED } from "./world";

const amount = track([[0, 0], [0.86, 0], [1, 1], [1.8, 1], [2.08, 0], [2.2, 0.0], [2.34, 1], [2.42, 1], [2.52, 0], [6, 0]]);

/** Silt, bubbles, and later the embers around the hot seed: one point cloud that follows the camera. */
export function Motes({ q }: { q: Quality }) {
  const ref = useRef<THREE.Points>(null!);
  const { g, m } = useMemo(() => {
    const n = q.tier === "low" ? 130 : 340, r = rng(31);
    const p = new Float32Array(n * 3), s = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { p.set([r(), r(), r()], i * 3); s.set([r() ** 3, r()], i * 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aS", new THREE.BufferAttribute(s, 2));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uA: { value: 0 }, uHot: { value: 0 }, uH: { value: 900 } },
      vertexShader: `attribute vec2 aS; uniform float uT, uHot, uH; varying float vB, vF;
        void main() {
          vec3 b = vec3(13., 9., 12.);
          float bub = step(.93, aS.y);
          vec3 p = position * b; p.y += uT * (mix(.06, .8, bub) + uHot * 1.3 * (.4 + aS.y)); p.x += sin(uT * .5 + aS.y * 40.) * .2;
          p = mod(p - cameraPosition, b) - b * vec3(.5, .5, .9);
          vec4 v = viewMatrix * vec4(p + cameraPosition, 1.);
          gl_Position = projectionMatrix * v; vB = bub * (1. - uHot);
          float d = -v.z; vF = smoothstep(.3, 1.4, d) * smoothstep(12., 5., d);
          gl_PointSize = clamp((.011 + .035 * aS.x + .035 * vB) * uH / max(d, .3), 1., 46.);
        }`,
      fragmentShader: `uniform float uA, uHot; varying float vB, vF;
        void main() {
          float r = length(gl_PointCoord - .5) * 2.;
          float soft = smoothstep(1., .0, r) * .5, ring = smoothstep(1., .85, r) * (smoothstep(.55, .95, r) * .7 + .08);
          float a = mix(soft, ring, vB) * uA * vF; if (a < .004) discard;
          gl_FragColor = vec4(mix(vec3(.62, .95, .8), vec3(3., .9, .2), uHot), a);
          ${OUT}
        }`,
    });
    return { g, m };
  }, [q]);
  useFrame(({ gl }, dt) => {
    const a = amount(S.t)[0];
    ref.current.visible = a > 0.01 || S.warm;
    m.uniforms.uT.value += Math.min(dt, 0.05);
    m.uniforms.uA.value = a;
    m.uniforms.uHot.value = ss(S.t, 2.08, 2.2);
    m.uniforms.uH.value = gl.domElement.height * 1.7;
  });
  return <points ref={ref} geometry={g} material={m} frustumCulled={false} renderOrder={5} />;
}

/** Pond bed, with seeds that lift off as you go down. */
export function Bed({ q }: { q: Quality }) {
  const root = useRef<THREE.Group>(null!);
  const seeds = useRef<THREE.InstancedMesh>(null!);
  const n = q.tier === "low" ? 46 : 100;
  const sn = useMemo(() => new SimplexNoise({ random: rng(3) }), []);
  const h = (x: number, z: number) => BED + 0.55 * sn.noise(x * 0.16, z * 0.16) + 0.16 * sn.noise(x * 0.7, z * 0.7) - 0.02 * Math.min(0, z);
  const ground = useMemo(() => {
    const g = new THREE.PlaneGeometry(50, 40, 110, 90); g.rotateX(-Math.PI / 2); g.translate(0, 0, -8);
    const p = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3), a = new THREE.Color("#3A3A26"), b = new THREE.Color("#1E2A1D"), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, h(x, z) + 0.035 * sn.noise(x * 3.1, z * 3.1));
      c.copy(a).lerp(b, 0.5 + 0.5 * sn.noise(x * 0.9 + 4, z * 0.9)); col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    return g;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const data = useMemo(() => {
    const r = rng(77);
    return Array.from({ length: n }, () => {
      const a = r() * 6.283, d = 0.9 + r() ** 0.7 * 6.5;
      const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.9 - 1.6;
      return { x, z, y: h(x, z), s: 0.11 + r() * 0.1, rise: r() < 0.72 ? 1.2 + r() * 6.5 : 0, w: r() * 0.3, p: r() * 6.28 };
    });
  }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  const o = useMemo(() => new THREE.Object3D(), []);
  const time = useRef(0);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), []);
  useFrame((_, dt) => {
    const t = S.t;
    root.current.visible = (t > 0.95 && t < 2.12) || S.warm;
    if (!root.current.visible) return;
    const T = (time.current += Math.min(dt, 0.05));
    const out = 1 - ss(t, 1.86, 2.08);
    root.current.position.y = -7 * ss(t, 1.8, 2.06);
    data.forEach((d, i) => {
      const k = ss(t, 1.12 + d.w, 1.78 + d.w * 0.6);
      o.position.set(d.x + Math.sin(T * 0.4 + d.p) * 0.12 * k, d.y + d.s * 0.55 + d.rise * k + Math.sin(T * 0.6 + d.p) * 0.08 * k, d.z);
      o.rotation.set(d.p + T * 0.25 * k, d.p * 2, T * 0.18 * k);
      o.scale.setScalar(d.s * out + 1e-4); o.updateMatrix(); seeds.current.setMatrixAt(i, o.matrix);
    });
    seeds.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={root}>
      <mesh geometry={ground} material={mat} receiveShadow />
      <instancedMesh ref={seeds} args={[G.seed, M.seed, n]} castShadow frustumCulled={false} />
    </group>
  );
}

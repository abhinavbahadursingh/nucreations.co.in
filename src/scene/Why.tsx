"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { S } from "@/lib/store";
import { rng, ss } from "@/lib/math";
import { G, M, mixTex } from "./assets";
import { Blob } from "./Blob";
import { OUT } from "./glsl";
import { lathe } from "./vessels";
import { ABOUT_Y, WHY_Y } from "./world";

const at = (k: number) => 4 + (0.7 * k) / 3;

/** Shows children only while the camera is near, and hands them a local clock and progress. */
function Stop({ y, t, span = 0.3, children, tick }: { y: number; t: number; span?: number; children: React.ReactNode; tick: (g: THREE.Group, time: number, p: number) => void }) {
  const ref = useRef<THREE.Group>(null!), T = useRef(0);
  useFrame((_, dt) => {
    ref.current.visible = Math.abs(S.t - t) < span || S.warm;
    if (!ref.current.visible) return;
    T.current += Math.min(dt, 0.05);
    tick(ref.current, T.current, (S.t - t) / span);
  });
  return <group ref={ref} position-y={y}>{children}</group>;
}

/** Hand-stacked heap that fits inside a round vessel. */
function heap(n: number, R: number, r: number, seed: number) {
  const q = rng(seed);
  return Array.from({ length: n }, (_, i) => {
    const k = Math.sqrt((i + 0.3) / n), a = i * 2.39996;
    return { p: [Math.cos(a) * k * R, r * 1.5 * (1 - k * k) + (q() - 0.5) * r * 0.35, Math.sin(a) * k * R] as [number, number, number], r: [q() * 6, q() * 6, q() * 6] as [number, number, number], s: r * (0.92 + q() * 0.2), g: Math.floor(q() * 5) };
  });
}
const Puffs = ({ items }: { items: ReturnType<typeof heap> }) => <>{items.map((b, i) => <mesh key={i} geometry={G.lo[b.g]} material={M.puff} position={b.p} rotation={b.r} scale={b.s} castShadow receiveShadow />)}</>;

export function Why() {
  const kat = useMemo(() => ({
    out: lathe([[0, 0], [0.62, 0], [0.72, 0.03], [0.98, 0.3], [1.12, 0.72], [1.15, 0.98], [1.22, 1.03], [1.21, 1.07], [1.13, 1.06]]),
    in: lathe([[1.13, 1.06], [1.08, 0.96], [1.04, 0.72], [0.9, 0.34], [0.6, 0.1], [0, 0.08]]),
    heap: heap(24, 0.86, 0.27, 6),
  }), []);
  const cup = useMemo(() => {
    const out: [number, number][] = [[0, 0], [0.5, 0], [0.54, 0.05], [0.56, 0.3], [0.66, 0.75], [0.76, 1.15], [0.82, 1.42], [0.88, 1.5], [0.85, 1.56], [0.78, 1.53]];
    return { out: lathe(out), in: lathe([[0.78, 1.53], [0.73, 1.38], [0.66, 1.0], [0.5, 0.2], [0, 0.18]]) };
  }, []);
  const clay = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#B4623A", roughness: 0.92, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      s.uniforms.uMix = { value: mixTex };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOp = position;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform mediump sampler3D uMix; varying vec3 vOp;")
        .replace("#include <color_fragment>", `float th = texture(uMix, vec3(.2, vOp.y * 2.1, .4)).b; float bl = texture(uMix, vOp * .5).r;
          diffuseColor.rgb *= mix(.72, 1.22, th * .5 + bl * .5) * mix(vec3(1.), vec3(.8, .62, .5), smoothstep(.55, .7, bl) * .5);`);
    };
    return m;
  }, []);
  const brass = useMemo(() => new THREE.MeshStandardMaterial({ color: "#EDB551", metalness: 0.72, roughness: 0.33, side: THREE.DoubleSide }), []);
  const steam = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uMix: { value: mixTex }, uT: { value: 0 } },
    vertexShader: "varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform mediump sampler3D uMix; uniform float uT; varying vec2 vU;
      void main() { vec2 p = vU; p.x += (texture(uMix, vec3(p.y * .5 - uT * .05, .3, uT * .03)).r - .5) * .7 * p.y;
        float w = .16 + p.y * .3; float a = smoothstep(w, 0., abs(p.x - .5)) * smoothstep(.42, .66, texture(uMix, vec3(p.x * .7, p.y * .45 - uT * .07, .7)).r + .1);
        a *= smoothstep(0., .2, p.y) * smoothstep(.95, .2, p.y); gl_FragColor = vec4(1., .98, .94, a * .42); ${OUT} }`,
  }), []);
  const seedRef = useRef<THREE.Mesh>(null!), puffRef = useRef<THREE.Mesh>(null!);
  const L = useRef<THREE.Mesh>(null!), R = useRef<THREE.Mesh>(null!), crumbs = useRef<THREE.Group>(null!);
  const bits = useMemo(() => { const r = rng(19); return Array.from({ length: 16 }, () => ({ p: [(r() - 0.5) * 0.6, (r() - 0.5) * 1.6, (r() - 0.5) * 1.3] as const, s: 0.025 + r() ** 2 * 0.075, g: Math.floor(r() * 5), v: r() })); }, []);

  return (
    <>
      <Stop y={WHY_Y[0]} t={at(0)} tick={(_, T, p) => {
        seedRef.current.rotation.set(0.5, T * 0.35 + p * 2, 0.2); seedRef.current.position.y = -0.62 + Math.sin(T * 0.9) * 0.05;
        puffRef.current.rotation.set(0.4 + p * 0.7, -T * 0.16 + p * 1.6, 0.3); puffRef.current.position.y = 0.2 + Math.sin(T * 0.7 + 1) * 0.06;
      }}>
        <mesh ref={seedRef} geometry={G.seed} material={M.seed} scale={0.4} position={[-1.0, -0.62, 0.75]} castShadow />
        <mesh ref={puffRef} geometry={G.hi} material={M.puff} scale={1.08} position={[0.35, 0.2, 0]} castShadow receiveShadow />
        <Blob position={[0.1, -1.45, 0]} size={[4, 2]} opacity={0.32} />
      </Stop>

      <Stop y={WHY_Y[1]} t={at(1)} tick={(g, T, p) => {
        const o = 0.2 + 0.36 * ss(p, -0.75, 0.05) + Math.sin(T * 0.8) * 0.02;
        L.current.position.x = o; R.current.position.x = -o;
        L.current.rotation.set(T * 0.06, 0.55, -0.16 - o * 0.2); R.current.rotation.set(T * 0.06, 0.05, 0.12 + o * 0.2);
        crumbs.current.children.forEach((c, i) => { const b = bits[i]; c.position.set(b.p[0] * (1 + o * 2), b.p[1] * (0.6 + o) + Math.sin(T * 0.7 + i) * 0.05 - p * 0.6 * b.v, b.p[2] + 0.4); c.rotation.set(T * 0.3 + i, i, T * 0.2); });
      }}>
        <mesh ref={L} geometry={G.half[0]} material={M.puff} scale={1.12} castShadow receiveShadow />
        <mesh ref={R} geometry={G.half[1]} material={M.puff} scale={1.12} castShadow receiveShadow />
        <group ref={crumbs}>{bits.map((b, i) => <mesh key={i} geometry={G.lo[b.g]} material={M.puff} scale={b.s} />)}</group>
        <Blob position={[0, -1.5, 0]} size={[4.2, 2]} opacity={0.3} />
      </Stop>

      <Stop y={WHY_Y[2]} t={at(2)} tick={(g, T, p) => { g.rotation.y = 0.4 + p * 0.9 + T * 0.03; }}>
        <group position-y={-0.85} scale={1.12}>
          <mesh geometry={kat.out} material={brass} castShadow receiveShadow /><mesh geometry={kat.in} material={brass} receiveShadow />
          <group position-y={0.86}><Puffs items={kat.heap} /></group>
          <Blob position={[0, 0, 0]} size={[4.4, 4.4]} opacity={0.75} />
        </group>
      </Stop>

      <Stop y={WHY_Y[3]} t={at(3)} tick={(g, T, p) => { g.rotation.y = -0.3 + p * 0.7; steam.uniforms.uT.value = T; }}>
        <group position={[-0.15, -0.95, 0]} scale={1.1}>
          <mesh geometry={cup.out} material={clay} castShadow receiveShadow /><mesh geometry={cup.in} material={clay} receiveShadow />
          <mesh position-y={1.32} rotation-x={-Math.PI / 2} receiveShadow><circleGeometry args={[0.725, 48]} /><meshStandardMaterial color="#B87A45" roughness={0.22} /></mesh>
          <mesh position={[0, 2.25, 0]} material={steam} renderOrder={6}><planeGeometry args={[1.5, 1.9]} /></mesh>
          <mesh position={[0, 2.25, 0]} rotation-y={1.4} material={steam} renderOrder={6}><planeGeometry args={[1.5, 1.9]} /></mesh>
          <Puffs items={[{ p: [1.12, 0.3, 0.35], r: [1, 2, 0], s: 0.33, g: 1 }, { p: [0.72, 0.27, 0.86], r: [0, 1, 2], s: 0.29, g: 3 }, { p: [1.36, 0.24, 0.98], r: [2, 0, 1], s: 0.26, g: 0 }, { p: [-1.05, 0.27, 0.62], r: [0, 4, 1], s: 0.3, g: 4 }]} />
          <Blob position={[0, 0, 0]} size={[3.6, 3.6]} opacity={0.8} /><Blob position={[1.05, 0.005, 0.7]} size={[1.9, 1.7]} opacity={0.6} /><Blob position={[-1.05, 0.005, 0.62]} size={[1, 1]} opacity={0.6} />
        </group>
      </Stop>
    </>
  );
}

/** One makhana, on its own, slowly rolling along as you read. */
export function About() {
  const ref = useRef<THREE.Mesh>(null!);
  return (
    <Stop y={ABOUT_Y} t={5.35} span={0.72} tick={(_, T, p) => {
      const x = p * 1.1; ref.current.position.x = x; ref.current.rotation.set(0.5, 0.4 + Math.sin(T * 0.3) * 0.04, -x * 1.05 + 0.4);
    }}>
      <mesh ref={ref} geometry={G.hi2} material={M.puff} scale={0.95} castShadow receiveShadow />
      <mesh position-y={-0.86} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[14, 8]} /><shadowMaterial color="#5a2a12" opacity={0.26} /></mesh>
      <Blob position={[0, -0.85, 0]} size={[3.4, 2.4]} opacity={0.42} />
    </Stop>
  );
}

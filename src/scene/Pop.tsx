"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { S } from "@/lib/store";
import type { Quality } from "@/lib/store";
import { clamp, lerp, outBack, outCubic, rm, rng, ss } from "@/lib/math";
import { G, heroU, M, shardU } from "./assets";
import { SEED } from "./world";
import { canPose } from "./canPose";

export const POP_AT = 2.41;

/** The hero: one seed that rises, heats, cracks and becomes a makhana. Every value is a pure function of S.t, so it runs backwards too. */
export function Hero() {
  const root = useRef<THREE.Group>(null!);
  const shell = useRef<THREE.Mesh>(null!);
  const puff = useRef<THREE.Mesh>(null!);
  const flash = useRef<THREE.PointLight>(null!);
  const T = useRef(0);
  useFrame((_, dt) => {
    const t = S.t, time = (T.current += Math.min(dt, 0.05));
    root.current.visible = (t > 1.1 && t < 3.42) || S.warm;
    if (!root.current.visible) return;

    const rise = ss(t, 1.25, 1.9);
    const heat = ss(t, 2.1, 2.38), crack = ss(t, 2.27, 2.41);
    const burst = rm(t, 2.41, 2.6), open = rm(t, 2.4, 2.535);
    shardU.uHeat.value = heat; shardU.uCrack.value = crack; shardU.uBurst.value = outCubic(burst) * 0.55 + burst * 0.45;
    heroU.uPuff.value = open;
    heroU.uHot.value = 1.1 * ss(t, 2.3, 2.41) * (1 - ss(t, 2.42, 2.52));

    const shake = (heat ** 2 * 0.012 + crack ** 2 * 0.03) * (1 - rm(t, 2.41, 2.43));
    const drift = 1 - ss(t, 1.9, 2.15);
    root.current.position.set(
      SEED.x + Math.sin(time * 0.5) * 0.1 * drift + Math.sin(time * 71) * shake,
      lerp(-15.7, SEED.y, rise) + Math.sin(time * 0.7) * 0.06 * drift + Math.sin(time * 83 + 2) * shake,
      SEED.z + Math.sin(time * 67 + 4) * shake * 0.5);

    shell.current.visible = t < 2.61 || S.warm;
    shell.current.scale.setScalar(lerp(0.34, 0.62, ss(t, 1.7, 2.15)) * (1 + heat * 0.03 + crack * 0.04));
    shell.current.rotation.set(0.35 + (1 - rise) * 3, -0.5 + (t - 2) * 1.5 + time * 0.12 * drift, 0.25 + Math.sin(time * 90) * shake);

    puff.current.visible = t > 2.28 || S.warm;
    const s = lerp(0.62, 1.13, outBack(open)) ;
    const go = rm(t, 3.12, 3.36); // last one into the container
    puff.current.scale.setScalar(lerp(t < 2.41 ? 0.62 : s, 0.3, ss(t, 2.86, 3.1)) * (1 - ss(go, 0.86, 1)) + 1e-4);
    puff.current.rotation.set(0.3 + (t - 2.4) * 1.1, (t - 2.4) * 3.2 + time * 0.1, 0.2);
    puff.current.position.set(0, ss(t, 2.86, 3.1) * 2.6 - go * go * 2.7, 0);

    flash.current.intensity = 3 * ss(t, 2.35, 2.415) * (1 - ss(t, 2.43, 2.56));
  });
  return (
    <group ref={root}>
      <mesh ref={shell} geometry={G.shard} material={M.shard} frustumCulled={false} />
      <mesh ref={puff} geometry={G.hi} material={M.hero} frustumCulled={false} />
      <pointLight ref={flash} color="#FFB15C" position={[0, 0.2, 1.6]} distance={9} />
    </group>
  );
}

type Bit = { v: number; dir: THREE.Vector3; R: number; s: number; d: number; ax: THREE.Vector3; sp: number; orbit: number };

/** Hundreds of popped pieces: burst out of the hero, hang in the air, then spiral into the container. */
export function Burst({ q }: { q: Quality }) {
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const per = Math.ceil(q.burst / 5);
  const bits = useMemo<Bit[]>(() => {
    const r = rng(12);
    return Array.from({ length: per * 5 }, (_, i) => {
      const y = r() * 2 - 1, a = r() * 6.283, k = Math.sqrt(1 - y * y);
      const dir = new THREE.Vector3(Math.cos(a) * k * 1.35, y, Math.sin(a) * k * 0.95 + 0.12);
      return { v: i % 5, dir, R: 1.7 + r() ** 0.65 * 5.2, s: 0.13 + r() ** 2 * 0.17, d: r(), ax: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), sp: 0.4 + r(), orbit: i < 14 ? i : -1 };
    });
  }, [per]);
  const m = useMemo(() => new THREE.Matrix4(), []), p = useMemo(() => new THREE.Vector3(), []), qn = useMemo(() => new THREE.Quaternion(), []), sc = useMemo(() => new THREE.Vector3(), []);
  const T = useRef(0);
  useFrame((_, dt) => {
    const t = S.t, time = (T.current += Math.min(dt, 0.05));
    const on = (t > 2.55 && t < 4.05) || S.warm;
    refs.current.forEach((x) => x && (x.visible = on));
    if (!on) return;
    const a0 = rm(t, 2.6, 2.92);
    const mouth = canPose.mouth;
    const idx = [0, 0, 0, 0, 0];
    for (const b of bits) {
      const a = outCubic(clamp(a0 * 1.15 - b.d * 0.15));
      p.copy(b.dir).multiplyScalar(0.5 + a * b.R);
      p.y -= a * a * 0.35;
      let s = b.s * ss(a, 0, 0.12);
      const st = 2.88 + b.d * 0.17, k = rm(t, st, st + 0.19);
      if (k > 0) {
        const e = k * k * (3 - 2 * k);
        const r0 = Math.hypot(p.x, p.z), th = Math.atan2(p.z, p.x) + e * e * 9.5;
        const r = r0 * (1 - e) ** 1.15 + 0.1 * (1 - k);
        const top = mouth + 0.9 - SEED.y;
        const y = k < 0.78 ? lerp(p.y, top, ss(k, 0, 0.78)) : lerp(top, mouth - 0.8 - SEED.y, ((k - 0.78) / 0.22) ** 1.6);
        p.set(Math.cos(th) * r, y, Math.sin(th) * r);
        s *= 1 - ss(k, 0.95, 1);
      }
      if (b.orbit >= 0) { // a few stay out and circle the container
        const o = ss(t, 3.3, 3.5);
        if (o > 0 || k >= 1) {
          const th = (b.orbit / 14) * 6.283 + time * 0.16 + t * 1.2, rr = 1.95 + 0.4 * Math.sin(b.orbit * 2.4);
          p.set(Math.cos(th) * rr, Math.sin(b.orbit * 1.9) * 1.55 + Math.sin(time * 0.5 + b.orbit) * 0.1, Math.sin(th) * rr);
          s = b.s * 0.85 * o * (1 - ss(p.z, 0.2, 1) * (1 - ss(Math.abs(p.x), 1.15, 1.5))); // never hide the label
        }
      }
      qn.setFromAxisAngle(b.ax, b.sp * (time * 0.35 + t * 7));
      m.compose(p.add(SEED), qn, sc.setScalar(s + 1e-5));
      refs.current[b.v]!.setMatrixAt(idx[b.v]++, m);
    }
    refs.current.forEach((x) => x && (x.instanceMatrix.needsUpdate = true));
  });
  return <>{G.lo.map((g, i) => <instancedMesh key={i} ref={(x) => { refs.current[i] = x; }} args={[g, M.puff, per]} frustumCulled={false} castShadow receiveShadow={q.tier === "high"} />)}</>;
}

/** Popped makhana drifting around the brand name; they lean away from the cursor. */
export function Floaters({ q }: { q: Quality }) {
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const { camera, size } = useThree();
  const per = Math.ceil(q.floaters / 5);
  const bits = useMemo(() => {
    const r = rng(41);
    const port = size.width < size.height;
    return Array.from({ length: per * 5 }, (_, i) => ({ x: ((i * 0.618034) % 1) * 2 - 1, y: ((i + 0.5) / (per * 5)) * 2 - 1 })).map(({ x, y }, i) => ({
      // spread over the screen, but never behind the small text
      ...(port ? i % 2 ? { x: 0.1 + (x + 1) * 0.4, y: 0.3 + (y + 1) * 0.1 } : { x: Math.sign(x) * (0.72 + 0.2 * Math.abs(x)), y: -0.66 + y * 0.1 } : x < 0.05 && y < 0.15 ? { x: 0.12 + (x + 1) * 0.8, y: y * 0.8 + 0.2 } : { x, y }), z: 4.2 + r() * 6.5, s: 0.085 + r() ** 2 * 0.17, p: r() * 6.28,
      ax: new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize(), o: new THREE.Vector2(), v: new THREE.Vector2(),
    }));
  }, [per]);
  const base = useMemo(() => new THREE.Vector3(), []), m = useMemo(() => new THREE.Matrix4(), []), p = useMemo(() => new THREE.Vector3(), []), qn = useMemo(() => new THREE.Quaternion(), []), sc = useMemo(() => new THREE.Vector3(), []);
  const T = useRef(0);
  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.04), t = S.t, time = (T.current += dt);
    const on = t < 1.05 || S.warm;
    refs.current.forEach((x) => x && (x.visible = on));
    if (!on) return;
    base.set(0, 1.8, 8.6 * (size.width < size.height ? 1.12 : 1));
    const asp = size.width / size.height, idx = [0, 0, 0, 0, 0];
    const inn = S.reveal;
    bits.forEach((b, i) => {
      const hh = b.z * 0.287, hw = hh * asp;
      const fall = t * t * 2.6 * (0.6 + (i % 4) * 0.25);
      p.set(b.x * hw * 1.02 + Math.sin(time * 0.31 + b.p) * 0.12, base.y + 0.25 + (b.y * 0.62 + 0.36) * hh + Math.sin(time * 0.5 + b.p * 2) * 0.09, base.z - b.z);
      // cursor push, as a damped spring in screen space
      if (S.pointerSeen) {
        const nx = b.x * 1.02 + b.o.x / hw, ny = (p.y + b.o.y - camera.position.y) / hh + 0.2;
        const dx = (nx - S.mx) * asp, dy = ny - S.my, d = Math.hypot(dx, dy) + 1e-3;
        const f = Math.max(0, 1 - d / 0.55) ** 2 * 9 * dt;
        b.v.x += (dx / d) * f; b.v.y += (dy / d) * f;
      }
      b.v.x += -b.o.x * 1.7 * dt; b.v.y += -b.o.y * 1.7 * dt;
      b.v.multiplyScalar(Math.exp(-1.6 * dt));
      b.o.addScaledVector(b.v, dt);
      const k = outBack(rm(inn, 0.05 + (i % 7) * 0.035, 0.3 + (i % 7) * 0.035));
      p.x = p.x * lerp(0.25, 1, k) + b.o.x; p.y += b.o.y - fall;
      p.y = Math.max(p.y, 0.05 + Math.sin(time + b.p) * 0.02); // they land and float
      qn.setFromAxisAngle(b.ax, b.p + time * (0.12 + 0.03 * (i % 5)) + (b.o.x + b.o.y) * 1.5);
      m.compose(p, qn, sc.setScalar(Math.max(0, k) * b.s * (asp < 1 ? 0.72 : 1) * (1 - ss(t, 0.85, 1)) + 1e-5));
      const vi = i % 5; refs.current[vi]!.setMatrixAt(idx[vi]++, m);
    });
    refs.current.forEach((x) => x && (x.instanceMatrix.needsUpdate = true));
  });
  return <>{G.lo.map((g, i) => <instancedMesh key={i} ref={(x) => { refs.current[i] = x; }} args={[g, M.puff, per]} frustumCulled={false} />)}</>;
}

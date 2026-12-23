"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type RapierNS from "@dimforge/rapier3d-compat";
import { S } from "@/lib/store";
import type { Quality } from "@/lib/store";
import { rng } from "@/lib/math";
import { sound } from "@/lib/sound";
import { G, M, makhanaGeometry } from "./assets";
import { Blob } from "./Blob";
import { BOWL_IN, BOWL_OUT, bowlCollider, lathe } from "./vessels";
import { BOWL_Y } from "./world";

type R = typeof RapierNS;
const STEP = 1 / 60;

/** Real rigid bodies. Rapier is only downloaded once the visitor is well past the pouch. */
export function Bowl({ q }: { q: Quality }) {
  const root = useRef<THREE.Group>(null!);
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  const { camera } = useThree();
  const per = Math.ceil(q.bowl / 5), n = per * 5;
  const out = useMemo(() => lathe(BOWL_OUT, 96), []), inn = useMemo(() => lathe(BOWL_IN, 96), []);
  const glaze = useMemo(() => new THREE.MeshStandardMaterial({ color: "#175244", roughness: 0.24, side: THREE.DoubleSide }), []);
  const inner = useMemo(() => new THREE.MeshStandardMaterial({ color: "#E58BA8", roughness: 0.5, side: THREE.DoubleSide }), []);
  const base = q.tier === "low" ? 0.335 : 0.262;
  const bits = useMemo(() => { const r = rng(55); return Array.from({ length: n }, (_, i) => ({ s: base * (0.85 + r() * 0.32), x: (r() - 0.5) * 1.5, z: (r() - 0.5) * 1.5, at: (i / n) * 2.6, q: [r() - 0.5, r() - 0.5, r() - 0.5, r()] })); }, [n, base]);
  const sim = useRef<{ RA: R; world: RapierNS.World; bodies: RapierNS.RigidBody[]; prev: Float32Array } | null>(null);
  const loading = useRef(false), acc = useRef(0), clock = useRef(0);
  const m = useMemo(() => new THREE.Matrix4(), []), p = useMemo(() => new THREE.Vector3(), []), qn = useMemo(() => new THREE.Quaternion(), []), sc = useMemo(() => new THREE.Vector3(), []);
  const ray = useMemo(() => new THREE.Raycaster(), []), v2 = useMemo(() => new THREE.Vector2(), []), tmp = useMemo(() => new THREE.Vector3(), []);

  const load = async () => {
    loading.current = true;
    const RA = (await import("@dimforge/rapier3d-compat")).default as unknown as R;
    await RA.init();
    const world = new RA.World({ x: 0, y: -9.2, z: 0 });
    world.timestep = STEP;
    const b = bowlCollider();
    world.createCollider(RA.ColliderDesc.trimesh(b.vertices, b.indices).setFriction(0.7).setRestitution(0.15));
    world.createCollider(RA.ColliderDesc.cuboid(30, 0.5, 30).setTranslation(0, -0.5, 0).setFriction(0.9));
    // unseen wall, so strays never roll under the words
    world.createCollider(RA.ColliderDesc.cuboid(0.1, 6, 8).setTranslation(-2.55, 6, 0));
    const hulls = [1, 2, 3, 4, 5].map((s) => makhanaGeometry(s, 1).attributes.position.array as Float32Array);
    const bodies = bits.map((d, i) => {
      const [a, e, f, w] = d.q, l = Math.hypot(a, e, f, w) || 1;
      const body = world.createRigidBody(RA.RigidBodyDesc.dynamic().setTranslation(d.x, 5.2 + (i % 4) * 0.35, d.z).setRotation({ x: a / l, y: e / l, z: f / l, w: w / l }).setLinearDamping(0.25).setAngularDamping(0.7).setCcdEnabled(true));
      const pts = hulls[i % 5].map((x) => x * d.s * 0.97);
      world.createCollider((RA.ColliderDesc.convexHull(pts) ?? RA.ColliderDesc.ball(d.s)).setDensity(0.35).setFriction(0.75).setRestitution(0.22), body);
      body.setEnabled(false);
      return body;
    });
    sim.current = { RA, world, bodies, prev: new Float32Array(n * 7) };
  };
  useEffect(() => () => { sim.current?.world.free(); sim.current = null; }, []);

  const flick = () => {
    const f = S.flick, w = sim.current; S.flick = null;
    if (!f || !w) return;
    ray.setFromCamera(v2.set(f.x, f.y), camera);
    const right = tmp.set(1, 0, 0).applyQuaternion(camera.quaternion).clone();
    let hit = false;
    for (const b of w.bodies) {
      if (!b.isEnabled()) continue;
      const t = b.translation(); p.set(t.x, t.y + BOWL_Y, t.z);
      const d = ray.ray.distanceToPoint(p), R0 = f.tap ? 0.75 : 0.5;
      if (d > R0) continue;
      const k = 1 - d / R0, mass = b.mass();
      const sp = Math.min(3.4, Math.hypot(f.dx, f.dy) * 26);
      const jx = f.tap ? (p.x - ray.ray.at(8, sc).x) * 1.5 : Math.sign(f.dx) * Math.min(3, Math.abs(f.dx) * 26);
      const up = f.tap ? 3.6 : 0.7 + sp * 0.55;
      b.applyImpulse({ x: right.x * jx * mass * k, y: up * mass * k, z: (f.tap ? (Math.random() - 0.5) * 1.4 : -f.dy * 6) * mass * k }, true);
      b.applyTorqueImpulse({ x: (Math.random() - 0.5) * mass * 0.12, y: 0, z: -jx * mass * 0.05 }, true);
      hit = true;
    }
    if (hit && f.tap) sound.tick();
  };

  useFrame((_, raw) => {
    const t = S.t;
    if (t > 2.9 && !loading.current) load().catch(() => { loading.current = true; });
    const on = t > 5.45 || S.warm;
    root.current.visible = on;
    if (!on) return;
    const w = sim.current;
    if (w && t > 5.78) {
      flick();
      const dt = Math.min(raw, 0.05);
      acc.current += dt; clock.current += dt;
      let guard = 0;
      while (acc.current >= STEP && guard++ < 3) {
        w.bodies.forEach((b, i) => {
          if (!b.isEnabled() && clock.current > bits[i].at) { b.setEnabled(true); b.setLinvel({ x: 0, y: -1.5, z: 0 }, true); }
          const a = b.translation(), r = b.rotation(); w.prev.set([a.x, a.y, a.z, r.x, r.y, r.z, r.w], i * 7);
          if (a.y < -3 || Math.abs(a.x) > 7 || Math.abs(a.z) > 7) { b.setTranslation({ x: bits[i].x * 0.5, y: 5, z: bits[i].z * 0.5 }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); }
        });
        w.world.step(); acc.current -= STEP;
      }
      if (guard > 3) acc.current = 0;
      const k = Math.min(1, acc.current / STEP), P = w.prev;
      w.bodies.forEach((b, i) => {
        const a = b.translation(), r = b.rotation(), o = i * 7;
        p.set(P[o] + (a.x - P[o]) * k, P[o + 1] + (a.y - P[o + 1]) * k, P[o + 2] + (a.z - P[o + 2]) * k);
        if (p.distanceToSquared(tmp.set(a.x, a.y, a.z)) > 1) p.copy(tmp);
        qn.set(P[o + 3], P[o + 4], P[o + 5], P[o + 6]); qn.slerp(new THREE.Quaternion(r.x, r.y, r.z, r.w), k);
        m.compose(p, qn, sc.setScalar(b.isEnabled() ? bits[i].s : 1e-5));
        refs.current[i % 5]!.setMatrixAt(Math.floor(i / 5), m);
      });
      refs.current.forEach((x) => x && (x.instanceMatrix.needsUpdate = true));
    }
    refs.current.forEach((x) => x && (x.visible = clock.current > 0 || S.warm));
  });

  return (
    <group ref={root} position-y={BOWL_Y}>
      <mesh geometry={out} material={glaze} castShadow receiveShadow />
      <mesh geometry={inn} material={inner} receiveShadow />
      <mesh position-y={0.001} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[30, 22]} /><shadowMaterial color="#5a2a12" opacity={0.3} /></mesh>
      <Blob position={[0, 0.004, 0]} size={[5.6, 4.6]} opacity={0.75} />
      {G.lo.map((g, i) => <instancedMesh key={i} ref={(x) => { refs.current[i] = x; }} args={[g, M.puff, per]} frustumCulled={false} castShadow receiveShadow />)}
    </group>
  );
}

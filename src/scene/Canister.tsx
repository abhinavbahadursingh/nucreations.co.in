"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";
import { flavours, type IngredientShape } from "@/config/site";
import { S } from "@/lib/store";
import { damp, lerp, outCubic, rm, rng, ss } from "@/lib/math";
import { Blob } from "./Blob";
import { defaultLook, label } from "./label";
import { canPose } from "./canPose";
import { SEED } from "./world";

const R = 0.98, H = 2.6, LID = 0.26;

const ring = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 96);
/** Round, thick-walled paper container: printed wrap, rolled rims, pale lining, and a lid that slides over the neck. */
function parts() {
  const wrap = new THREE.CylinderGeometry(R, R, H - 0.12, 96, 1, true, Math.PI); // artwork centre faces the camera
  const h = H / 2;
  return {
    wrap,
    rims: [
      ring([[0, -h], [R - 0.03, -h], [R + 0.012, -h + 0.012], [R + 0.022, -h + 0.04], [R + 0.012, -h + 0.07], [R - 0.005, -h + 0.075]]),
      ring([[R - 0.005, h - 0.075], [R + 0.01, h - 0.07], [R + 0.014, h - 0.03], [R, h - 0.006], [R - 0.025, h], [R - 0.05, h - 0.01], [R - 0.055, h - 0.06]]),
    ],
    lining: ring([[R - 0.055, h - 0.02], [R - 0.055, -h + 0.06], [0, -h + 0.06]]),
    lid: ring([[R + 0.022, 0], [R + 0.045, 0.004], [R + 0.052, 0.02], [R + 0.052, LID - 0.07], [R + 0.042, LID - 0.03], [R + 0.012, LID - 0.006], [R - 0.03, LID], [R - 0.09, LID], [R - 0.11, LID - 0.022], [0, LID - 0.022]]),
  };
}

/** Small ingredient shapes, one of which orbits the container for each flavour in the config. */
function ingredientGeometry(shape: IngredientShape): THREE.BufferGeometry {
  if (shape === "leaf") {
    const g = new THREE.PlaneGeometry(1, 2, 12, 20), p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const v = (p.getY(i) + 1) / 2, u = p.getX(i) * 2, w = 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.96 + 0.02)), 0.75) * (1 + 0.06 * Math.sin(v * 60)); p.setXYZ(i, u * w, v * 2 - 1, 0.25 * u * u * w + 0.35 * Math.sin(v * 2.6) + 0.04 * Math.cos(v * 34) * Math.abs(u)); }
    g.computeVertexNormals(); return g;
  }
  if (shape === "chilli") {
    const c = new THREE.CatmullRomCurve3([[-0.1, 1, 0], [0.1, 0.4, 0], [0.12, -0.3, 0], [-0.25, -1, 0]].map((a) => new THREE.Vector3(...(a as [number, number, number]))));
    const g = new THREE.TubeGeometry(c, 30, 0.24, 14), p = g.attributes.position as THREE.BufferAttribute, q = new THREE.Vector3();
    for (let i = 0; i <= 30; i++) { c.getPointAt(i / 30, q); const k = Math.pow(1 - i / 30, 0.55) * Math.min(1, 0.55 + i / 6); for (let j = 0; j <= 14; j++) { const n = i * 15 + j; p.setXYZ(n, lerp(q.x, p.getX(n), k), lerp(q.y, p.getY(n), k), lerp(q.z, p.getZ(n), k)); } }
    g.computeVertexNormals(); return g;
  }
  if (shape === "crystal") { const g = new THREE.IcosahedronGeometry(0.8, 0); g.scale(1, 1.25, 0.8); return g; }
  if (shape === "cube") return new THREE.BoxGeometry(1, 0.85, 1.1, 1, 1, 1);
  if (shape === "drop") return new THREE.LatheGeometry(Array.from({ length: 24 }, (_, i) => { const a = (i / 23) * Math.PI; return new THREE.Vector2(0.62 * Math.sin(a) * Math.pow(Math.sin(a / 2), 1.2), Math.cos(a)); }), 28);
  const g = new THREE.IcosahedronGeometry(0.6, 6), p = g.attributes.position as THREE.BufferAttribute, sn = new SimplexNoise({ random: rng(2) });
  for (let i = 0; i < p.count; i++) { const k = 1 + 0.1 * Math.abs(sn.noise3d(p.getX(i) * 5, p.getY(i) * 5, p.getZ(i) * 5)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}

function Ingredients() {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const n = 9;
  const geos = useMemo(() => flavours.map((f) => ingredientGeometry(f.ingredient.shape)), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.42 }), []);
  const o = useMemo(() => new THREE.Object3D(), []);
  const T = useRef(0), show = useRef(0), cur = useRef(0);
  useFrame((_, dt) => {
    T.current += Math.min(dt, 0.05);
    const want = S.t > 3.3 && S.t < 3.95 ? 1 : 0;
    show.current = damp(show.current, cur.current === S.flavour ? want : 0, 7, dt);
    if (cur.current !== S.flavour && show.current < 0.03) cur.current = S.flavour;
    ref.current.visible = show.current > 0.01 || S.warm;
    if (!ref.current.visible) return;
    ref.current.geometry = geos[cur.current];
    mat.color.set(flavours[cur.current].ingredient.colour);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 - T.current * 0.22, r = 1.75 + 0.3 * Math.sin(i * 2.3);
      o.position.set(Math.cos(a) * r, Math.sin(i * 2.1) * 1.35 + Math.sin(T.current * 0.6 + i) * 0.08, Math.sin(a) * r).add(SEED);
      o.rotation.set(T.current * 0.4 + i, i * 1.7 + T.current * 0.3, i);
      o.scale.setScalar((0.15 + 0.05 * ((i * 7) % 3)) * show.current + 1e-4);
      o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geos[0], mat, n]} frustumCulled={false} castShadow />;
}

export function Canister() {
  const root = useRef<THREE.Group>(null!), body = useRef<THREE.Group>(null!), lid = useRef<THREE.Group>(null!), blob = useRef<THREE.Group>(null!);
  const geo = useMemo(parts, []);
  const mats = useMemo(() => ({
    wrap: new THREE.MeshStandardMaterial({ map: label(0), roughness: 0.42 }),
    lid: new THREE.MeshStandardMaterial({ color: (flavours[0] ?? defaultLook).accent, roughness: 0.38 }),
    rim: new THREE.MeshStandardMaterial({ color: "#FBEFD8", roughness: 0.5 }),
    lining: new THREE.MeshStandardMaterial({ color: "#EBD9B8", roughness: 0.8, side: THREE.DoubleSide }),
  }), []);
  const shown = useRef(0), swap = useRef(1), T = useRef(0);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), t = S.t;
    root.current.visible = (t > 2.88 && t < 4.08) || S.warm;
    if (!root.current.visible) return;
    T.current += dt;
    const up = outCubic(rm(t, 2.9, 3.08));
    const shut = rm(t, 3.33, 3.45);
    const squash = Math.sin(rm(t, 3.44, 3.54) * Math.PI) * 0.03;
    root.current.position.set(SEED.x, SEED.y - 0.12 + lerp(-5.5, 0, up) + Math.sin(T.current * 0.8) * 0.03, SEED.z);
    canPose.mouth = SEED.y - 0.12 + H / 2;
    body.current.scale.set(1 + squash, 1 - squash, 1 + squash);
    // the lid waits out of view until the last makhana is in, then drops and settles with a small twist
    lid.current.visible = shut > 0 || S.warm;
    lid.current.position.y = H / 2 - LID + 0.045 + 3.6 * (1 - shut) ** 2;
    lid.current.rotation.set(0.32 * (1 - shut), (1 - shut) * 2.4, 0.2 * (1 - shut));

    // drag with momentum, then ease back to the front
    if (!S.dragging) {
      S.yaw += S.yawV * dt; S.yawV *= Math.exp(-2.2 * dt);
      if (Math.abs(S.yawV) < 0.4) S.yaw = damp(S.yaw, Math.round(S.yaw / (Math.PI * 2)) * Math.PI * 2, 0.9, dt);
    }
    // flavour change: one full turn, artwork swapped while the back is showing
    if (shown.current !== S.flavour && swap.current >= 1) swap.current = 0;
    if (swap.current < 1) {
      swap.current = Math.min(1, swap.current + dt / 0.9);
      if (swap.current > 0.5 && shown.current !== S.flavour) {
        shown.current = S.flavour;
        mats.wrap.map = label(S.flavour);
        mats.lid.color.set((flavours[S.flavour] ?? defaultLook).accent);
      }
    }
    const e = swap.current, turn = e < 0.5 ? 4 * e ** 3 : 1 - (-2 * e + 2) ** 3 / 2;
    body.current.rotation.y = -0.16 + Math.sin(T.current * 0.45) * 0.09 + S.yaw + turn * Math.PI * 2 + (1 - up) * 1.4 + ss(t, 3.7, 4) * 0.8;
    body.current.rotation.x = 0.05;
    blob.current.scale.setScalar(0.4 + 0.6 * up);
  });
  return (
    <>
      <group ref={root}>
        <group ref={body}>
          <mesh geometry={geo.wrap} material={mats.wrap} castShadow receiveShadow />
          {geo.rims.map((g, i) => <mesh key={i} geometry={g} material={mats.rim} castShadow receiveShadow />)}
          <mesh geometry={geo.lining} material={mats.lining} receiveShadow />
          <group ref={lid}><mesh geometry={geo.lid} material={mats.lid} castShadow receiveShadow /></group>
        </group>
        <group ref={blob}><Blob position={[0, -H / 2 - 0.03, 0]} size={[3.7, 2.6]} opacity={0.6} /></group>
      </group>
      {flavours.length > 0 && <Ingredients />}
    </>
  );
}

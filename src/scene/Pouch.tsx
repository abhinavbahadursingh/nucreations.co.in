"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";
import { flavours, type IngredientShape } from "@/config/site";
import { S } from "@/lib/store";
import { damp, lerp, outCubic, rm, rng, ss } from "@/lib/math";
import { mixTex } from "./assets";
import { Blob } from "./Blob";
import { defaultLook, label } from "./label";
import { pouchPose } from "./pouchPose";
import { SEED } from "./world";

const HW = 1.08, HH = 1.6;

/** Stand-up pouch: two printed panels, a round base and a crimped top. The open mouth is a morph target. */
function pouchGeometry() {
  const U = 44, V = 60;
  const sn = new SimplexNoise({ random: rng(17) });
  const build = (open: boolean) => {
    const pos: number[] = [];
    for (const side of [1, -1]) for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const u = (i / U) * 2 - 1, v = j / V;
      const topShut = 1 - ss(v, 0.5, 0.9);
      let T = 0.36 * (1 - ss(v, 0, 0.5) * 0.0) * (0.86 + 0.24 * Math.sin(Math.PI * Math.min(1, v * 1.35)));
      T *= open ? lerp(topShut, 1, 0.62 * ss(v, 0.4, 1) + 0.0) : topShut;
      const prof = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u) / 0.955, 2.3)), 0.72);
      const wr = (sn.noise3d(u * 2.2 + side * 5, v * 3.2, 1) * 0.028 + sn.noise3d(u * 5, v * 2.2 + side * 3, 7) * 0.014) * prof * ss(v, 0.02, 0.2) * (1 - 0.7 * ss(v, 0.86, 0.95));
      const pinch = 0.03 * Math.sin(u * 26 + sn.noise3d(u * 3, 2, 2) * 2) * Math.exp(-(((v - 0.86) / 0.05) ** 2)) * prof * (open ? 0.2 : 1);
      const hw = HW * (1 - 0.11 * T * (open ? 1.2 : 1) - 0.018 * Math.sin(v * Math.PI));
      const sag = 0.1 * u * u * (1 - v) ** 6;
      pos.push(u * hw, (v - 0.5) * 2 * HH + sag, side * Math.max(0.006, T * prof + (wr + pinch) * Math.min(1, 0.25 + T * 4)));
    }
    // base
    pos.push(0, -HH + 0.1, 0);
    return pos;
  };
  const idx: number[] = [], uv: number[] = [];
  const row = U + 1, panel = row * (V + 1);
  const g = new THREE.BufferGeometry();
  for (const s of [0, 1]) {
    const start = idx.length;
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      uv.push(s ? 1 - i / U : i / U, j / V);
      if (i < U && j < V) { const a = s * panel + j * row + i, b = a + row; if (s) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    g.addGroup(start, idx.length - start, s);
  }
  uv.push(0.5, 0);
  const c = panel * 2, st = idx.length;
  for (let i = 0; i < U; i++) idx.push(c, i + 1, i, c, panel + i, panel + i + 1);
  g.addGroup(st, idx.length - st, 2);
  g.setIndex(idx);
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const mk = (p: number[]) => { const t = new THREE.BufferGeometry(); t.setIndex(idx.slice(0, st)); t.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); t.computeVertexNormals(); return t; };
  const shut = mk(build(false)), open = mk(build(true));
  g.setAttribute("position", shut.attributes.position); g.setAttribute("normal", shut.attributes.normal);
  g.morphAttributes.position = [open.attributes.position as THREE.BufferAttribute];
  g.morphAttributes.normal = [open.attributes.normal as THREE.BufferAttribute];
  return g;
}

/** Small ingredient shapes, one of which orbits the pouch for each flavour in the config. */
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

export function Pouch() {
  const root = useRef<THREE.Group>(null!);
  const mesh = useRef<THREE.Mesh>(null!);
  const blob = useRef<THREE.Group>(null!);
  const geo = useMemo(pouchGeometry, []);
  const mats = useMemo(() => {
    const mk = (face: "front" | "back" | null) => {
      const m = new THREE.MeshStandardMaterial({ map: face ? label(face, 0) : null, color: face ? "#fff" : (flavours[0] ?? defaultLook).accent, roughness: 0.46, metalness: 0.02, side: THREE.DoubleSide });
      m.onBeforeCompile = (s) => { // fine foil crinkle
        s.uniforms.uMix = { value: mixTex };
        s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOp = position;");
        s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform mediump sampler3D uMix; varying vec3 vOp;")
          .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
            { vec3 q = vOp * vec3(.42, .3, .42); float e = .02;
              float h = texture(uMix, q).r, hx = texture(uMix, q + vec3(e, 0., 0.)).r, hy = texture(uMix, q + vec3(0., e, 0.)).r;
              normal = normalize(normal + vec3(h - hx, h - hy, 0.) * 1.5); }`)
          .replace("#include <map_fragment>", `#include <map_fragment>
            if (!gl_FrontFacing) diffuseColor.rgb = vec3(.62, .58, .5);`);
      };
      m.customProgramCacheKey = () => "pouch" + (face ? 1 : 0);
      return m;
    };
    return [mk("front"), mk("back"), mk(null)];
  }, []);
  const shown = useRef(0), swap = useRef(1), T = useRef(0);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05), t = S.t;
    root.current.visible = (t > 2.88 && t < 4.08) || S.warm;
    if (!root.current.visible) return;
    T.current += dt;
    const up = outCubic(rm(t, 2.9, 3.08));
    const open = 1 - ss(t, 3.38, 3.46);
    const y = SEED.y + lerp(-5.5, 0, up);
    const squash = Math.sin(rm(t, 3.38, 3.5) * Math.PI) * 0.045;
    root.current.position.set(SEED.x, y + Math.sin(T.current * 0.8) * 0.03, SEED.z);
    pouchPose.mouth = SEED.y + HH;
    if (!mesh.current.morphTargetInfluences) mesh.current.updateMorphTargets();
    mesh.current.morphTargetInfluences![0] = open;
    mesh.current.scale.set(1 + squash, 1 - squash, 1 + squash);

    // drag with momentum, then ease back to the front
    if (!S.dragging) {
      S.yaw += S.yawV * dt; S.yawV *= Math.exp(-2.2 * dt);
      if (Math.abs(S.yawV) < 0.4) S.yaw = damp(S.yaw, Math.round(S.yaw / (Math.PI * 2)) * Math.PI * 2, 0.9, dt);
    }
    // flavour change: one full turn, artwork swapped while the pouch is edge-on
    if (shown.current !== S.flavour && swap.current >= 1) swap.current = 0;
    if (swap.current < 1) {
      swap.current = Math.min(1, swap.current + dt / 0.9);
      if (swap.current > 0.3 && shown.current !== S.flavour) {
        shown.current = S.flavour;
        mats[0].map = label("front", S.flavour); mats[1].map = label("back", S.flavour);
        mats[2].color.set((flavours[S.flavour] ?? defaultLook).accent);
      }
    }
    const e = swap.current, turn = e < 0.5 ? 4 * e ** 3 : 1 - (-2 * e + 2) ** 3 / 2;
    mesh.current.rotation.y = -0.38 + ss(t, 3.0, 3.5) * 0.12 + Math.sin(T.current * 0.45) * 0.07 + S.yaw + turn * Math.PI * 2 + (1 - up) * 1.4 + ss(t, 3.7, 4) * 0.8;
    mesh.current.rotation.x = 0.03;
    blob.current.scale.setScalar(0.4 + 0.6 * up);
  });
  return (
    <>
      <group ref={root}>
        <mesh ref={mesh} geometry={geo} material={mats} castShadow receiveShadow />
        <group ref={blob}><Blob position={[0, -HH - 0.02, 0]} size={[3.6, 1.9]} opacity={0.5} /></group>
      </group>
      {flavours.length > 0 && <Ingredients />}
    </>
  );
}

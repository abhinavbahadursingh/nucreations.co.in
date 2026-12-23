"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clamp, lerp, rng, ss } from "@/lib/math";

/**
 * Makhana flower (Euryale ferox): a small violet star on a thick, spiny, golden stalk.
 * Units: the open petal cluster is about 1 wide. y = 0 is the waterline and the sway pivot.
 */
const HEAD = 1.38; // petals and sepals are drawn this much larger than the stalk
const TOP = 0.84; // where petals and sepals attach
const FOOT = -0.55; // stalk carries on under water and meets the stem

/** Centre line: nearly straight, easing towards the viewer (+z) near the head. */
const line = (y: number, out: THREE.Vector3) => { const k = clamp(y / TOP); return out.set(0.045 * Math.sin(k * 3.1), y, 0.2 * k ** 2.3); };
/** Stalk radius, swelling into the urn-shaped base, then a neck under the petals. */
const girth = (y: number) => lerp(0.05, 0.14, ss(y, FOOT, 0)) + 0.165 * ss(y, 0.2, 0.56) - 0.1 * ss(y, 0.62, TOP) + 0.01 * Math.sin(y * 9);

function frame(y: number) {
  const p = line(y, new THREE.Vector3()), T = line(y + 0.01, new THREE.Vector3()).sub(line(y - 0.01, new THREE.Vector3())).normalize();
  const X = new THREE.Vector3(1, 0, 0).addScaledVector(T, -T.x).normalize();
  return { p, T, X, Z: new THREE.Vector3().crossVectors(X, T) };
}

type Sheet = { pos: number[]; col: number[]; idx: number[] };
function toGeometry({ pos, col, idx }: Sheet) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function bodyGeometry() {
  const A = 36, H = 54, s: Sheet = { pos: [], col: [], idx: [] };
  const gold = new THREE.Color("#C4802F"), shade = new THREE.Color("#6B5A2A"), c = new THREE.Color();
  for (let j = 0; j <= H; j++) {
    const y = lerp(FOOT, TOP, j / H), f = frame(y);
    for (let i = 0; i <= A; i++) {
      const a = (i / A) * Math.PI * 2, rib = Math.cos(a * 9);
      const r = girth(y) * (1 + 0.035 * rib);
      s.pos.push(f.p.x + (f.X.x * Math.cos(a) + f.Z.x * Math.sin(a)) * r, f.p.y + (f.X.y * Math.cos(a) + f.Z.y * Math.sin(a)) * r, f.p.z + (f.X.z * Math.cos(a) + f.Z.z * Math.sin(a)) * r);
      c.copy(gold).lerp(shade, clamp(0.32 - 0.22 * rib + 0.22 * Math.sin(y * 7 + a * 2) + 0.7 * ss(y, 0.05, -0.3) + 0.35 * ss(y, 0.7, TOP)));
      s.col.push(c.r, c.g, c.b);
      if (i < A && j < H) { const p = j * (A + 1) + i, q = p + A + 1; s.idx.push(p, q, p + 1, p + 1, q, q + 1); }
    }
  }
  return toGeometry(s);
}

/** Narrow lance-shaped petal, growing along +y; +z is the outside. */
function petalGeometry() {
  const U = 4, V = 12, s: Sheet = { pos: [], col: [], idx: [] };
  const base = new THREE.Color("#3A0F9E"), mid = new THREE.Color("#5A22D6"), tip = new THREE.Color("#7C4DFF"), c = new THREE.Color();
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const v = j / V, u = (i / U) * 2 - 1;
    const w = 0.125 * Math.sin(Math.PI * Math.pow(v * 0.93 + 0.07, 0.8)) ** 0.85 + 0.002;
    s.pos.push(u * w, v, 0.1 * v * v - u * u * w * 0.75);
    c.copy(base).lerp(mid, ss(v, 0.05, 0.45)).lerp(tip, ss(v + 0.15 * Math.abs(u), 0.55, 1.1));
    s.col.push(c.r, c.g, c.b);
    if (i < U && j < V) { const a = j * (U + 1) + i, b = a + U + 1; s.idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  return toGeometry(s);
}

function spineGeometry() {
  const g = new THREE.ConeGeometry(1, 1, 4, 1, true); g.translate(0, 0.5, 0);
  const a = new THREE.Color("#D9A04A"), b = new THREE.Color("#5E3517"), P = g.attributes.position, col: number[] = [];
  for (let i = 0; i < P.count; i++) { const c = P.getY(i) > 0.5 ? b : a; col.push(c.r, c.g, c.b); }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.deleteAttribute("uv");
  return g;
}

/** Long pointed sepal: crimson lining inside, green-brown spiny back. */
function sepalGeometry(spine: THREE.BufferGeometry) {
  const U = 6, V = 14, sheets: THREE.BufferGeometry[] = [];
  const half = (v: number) => 0.122 * Math.pow(1 - v, 0.62) * (0.88 + 0.5 * v) + 0.001;
  const bend = (v: number) => 0.045 * Math.sin(v * 3.1) - 0.07 * v * v; // tip lifts a little when spread
  for (const outside of [true, false]) {
    const s: Sheet = { pos: [], col: [], idx: [] }, c = new THREE.Color();
    const a = new THREE.Color(outside ? "#7A5E2A" : "#8E1240"), b = new THREE.Color(outside ? "#5F5A2A" : "#C2186B");
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const v = j / V, u = (i / U) * 2 - 1, w = half(v);
      s.pos.push(u * w, v * 0.6, bend(v) - u * u * w * 0.55 + (outside ? 0.012 * (1 - v) : 0));
      c.copy(a).lerp(b, ss(v, 0.05, 0.6) * (1 - 0.35 * Math.abs(Math.cos(u * 9))));
      s.col.push(c.r, c.g, c.b);
      if (i < U && j < V) { const p = j * (U + 1) + i, q = p + U + 1; if (outside) s.idx.push(p, p + 1, q, p + 1, q + 1, q); else s.idx.push(p, q, p + 1, p + 1, q, q + 1); }
    }
    sheets.push(toGeometry(s));
  }
  const r = rng(61);
  for (let i = 0; i < 46; i++) {
    const v = r() ** 1.3 * 0.86, u = (r() * 2 - 1) * 0.85, w = half(v), g = spine.clone();
    g.scale(0.0055, 0.035 + r() * 0.045, 0.0055); g.rotateX(Math.PI / 2 - 0.5 + (r() - 0.5) * 0.5); g.rotateY((r() - 0.5) * 0.7);
    g.translate(u * w, v * 0.6, bend(v) - u * u * w * 0.55 + 0.008); sheets.push(g);
  }
  return mergeGeometries(sheets)!;
}

/** Spines cover stalk and base at random, so any prefix of the list is an even, thinner coat. */
function spineMatrices(n: number) {
  const r = rng(97), out = new Float32Array(n * 16);
  const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4();
  for (let i = 0; i < n;) {
    const y = lerp(-0.12, TOP - 0.02, r()), R = girth(y);
    if (r() > R / 0.32) continue; // even density per area
    const f = frame(y), a = r() * Math.PI * 2, len = 0.04 + r() ** 1.4 * 0.08;
    d.copy(f.X).multiplyScalar(Math.cos(a)).addScaledVector(f.Z, Math.sin(a));
    p.copy(f.p).addScaledVector(d, R * 0.97);
    d.addScaledVector(f.T, 0.2 + r() * 0.5).add(s.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.45)).normalize();
    m.compose(p, q.setFromUnitVectors(up, d), s.set(0.0075, len, 0.0075)).toArray(out, i * 16);
    i++;
  }
  return out;
}

/** [count, closed lean, open lean, length] from heart to outside */
const LAYERS = [[8, -0.04, 0.08, 0.47], [10, -0.13, 0.34, 0.51], [11, -0.24, 0.62, 0.55]] as const;
const PETALS = LAYERS.reduce((n, l) => n + l[0], 0);

/** Geometry and materials shared by every flower in the pond. */
export function useFlowerKit(maxSpines: number) {
  const kit = useMemo(() => {
    const spine = spineGeometry();
    const petalM = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.46 });
    petalM.onBeforeCompile = (s) => { // satin translucency, and enough own colour to stay violet in the warm mist
      s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .42;");
    };
    const barkM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68 });
    return { body: bodyGeometry(), petal: petalGeometry(), sepal: sepalGeometry(spine), spine, spines: spineMatrices(maxSpines), petalM, barkM };
  }, [maxSpines]);
  useEffect(() => () => { [kit.body, kit.petal, kit.sepal, kit.spine, kit.petalM, kit.barkM].forEach((x) => x.dispose()); }, [kit]);
  return kit;
}

export function MakhanaFlower({ kit, open, spines, phase, scale, turn, lean = [0, 0] }: {
  kit: ReturnType<typeof useFlowerKit>; open: () => number; spines: number; phase: number; scale: number; turn: number; lean?: [number, number];
}) {
  const root = useRef<THREE.Group>(null!), petals = useRef<THREE.InstancedMesh>(null!), sepals = useRef<THREE.InstancedMesh>(null!);
  const o = useMemo(() => { const x = new THREE.Object3D(); x.rotation.order = "YXZ"; return x; }, []);
  const jit = useMemo(() => { const r = rng(4 + Math.round(phase * 10)); return Array.from({ length: PETALS + 4 }, () => [r() - 0.5, r() - 0.5, r() - 0.5]); }, [phase]);
  const coat = useMemo(() => {
    const m = new THREE.InstancedMesh(kit.spine, kit.barkM, spines);
    (m.instanceMatrix.array as Float32Array).set(kit.spines.subarray(0, spines * 16)); m.frustumCulled = false;
    return m;
  }, [kit, spines]);
  useEffect(() => () => { coat.dispose(); }, [coat]);
  const head = useMemo(() => { const f = frame(TOP); return { p: f.p, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), f.T) }; }, []);
  const last = useRef(-1), time = useRef(phase * 7);
  useFrame((_, dt) => {
    const T = (time.current += Math.min(dt, 0.05));
    root.current.rotation.set(lean[0] + Math.sin(T * 0.62) * 0.016, 0, lean[1] + Math.cos(T * 0.47) * 0.02); // sways from the waterline
    const k = open(), breathe = Math.sin(T * 0.7) * 0.012;
    if (Math.abs(k + breathe - last.current) < 0.0008) return;
    last.current = k + breathe;
    let n = 0;
    LAYERS.forEach(([c, a0, a1, len], l) => {
      const kk = ss(k, (2 - l) * 0.16, 0.66 + (2 - l) * 0.17), r = 0.045 + l * 0.04;
      for (let i = 0; i < c; i++, n++) {
        const j = jit[n], th = ((i + l * 0.5) / c) * Math.PI * 2 + j[0] * 0.2;
        o.rotation.set(lerp(a0, a1 + j[1] * 0.16, kk) + breathe * (l + 1) * 0.6, th, j[2] * 0.15);
        o.position.set(Math.sin(th) * r, -0.05, Math.cos(th) * r);
        o.scale.setScalar(len * (1 + j[2] * 0.14)); o.updateMatrix(); petals.current.setMatrixAt(n, o.matrix);
      }
    });
    petals.current.instanceMatrix.needsUpdate = true;
    const so = ss(k, 0, 0.66);
    for (let i = 0; i < 4; i++) {
      const j = jit[PETALS + i], th = (i / 4) * Math.PI * 2 + 0.62 + j[0] * 0.2;
      o.rotation.set(lerp(-0.3, 1.47 + j[1] * 0.1, so) + breathe, th, 0);
      o.position.set(Math.sin(th) * 0.15, -0.045, Math.cos(th) * 0.15);
      o.scale.set(lerp(1.45, 1.15, so), lerp(0.7, 0.98 + j[2] * 0.08, so), 1); o.updateMatrix(); sepals.current.setMatrixAt(i, o.matrix);
    }
    sepals.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={root}>
      <group scale={scale} rotation-y={turn}>
        <mesh geometry={kit.body} material={kit.barkM} castShadow receiveShadow />
        <primitive object={coat} />
        <group position={head.p} quaternion={head.q} scale={HEAD}>
          <instancedMesh ref={petals} args={[kit.petal, kit.petalM, PETALS]} castShadow frustumCulled={false} />
          <instancedMesh ref={sepals} args={[kit.sepal, kit.petalM, 4]} castShadow frustumCulled={false} />
        </group>
      </group>
    </group>
  );
}

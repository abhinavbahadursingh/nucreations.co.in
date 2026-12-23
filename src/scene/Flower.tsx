"use client";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clamp, lerp, rng, ss } from "@/lib/math";
import { mixTex } from "./assets";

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
  const gold = new THREE.Color("#A8763A"), shade = new THREE.Color("#565C30"), c = new THREE.Color();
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

/** Narrow lance-shaped petal, growing along +y; +z is the outside. Creased along the midrib, edges rolled, tip curling back. */
function petalGeometry() {
  const U = 6, V = 16, s: Sheet = { pos: [], col: [], idx: [] };
  const base = new THREE.Color("#CDBBEA"), mid = new THREE.Color("#5B2CC4"), tip = new THREE.Color("#7F5BE6"), c = new THREE.Color();
  for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
    const v = j / V, u = (i / U) * 2 - 1;
    const w = 0.118 * Math.sin(Math.PI * Math.pow(v * 0.94 + 0.06, 0.88)) ** 0.8 + 0.0015;
    const curl = 0.05 * v * v + 0.11 * Math.pow(v, 5), roll = -u * u * w * 0.85 + 0.35 * w * Math.pow(Math.abs(u), 5), crease = 0.012 * Math.exp(-u * u * 14) * Math.sin(Math.PI * v);
    s.pos.push(u * w * (1 + 0.05 * Math.sin(v * 21 + u * 2)), v - 0.03 * Math.pow(v, 6), curl + roll + crease);
    c.copy(base).lerp(mid, ss(v, 0, 0.3)).lerp(tip, 0.75 * ss(v + 0.2 * Math.abs(u), 0.5, 1.15));
    s.col.push(c.r, c.g, c.b);
    if (i < U && j < V) { const a = j * (U + 1) + i, b = a + U + 1; s.idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  return toGeometry(s);
}

function spineGeometry() {
  const g = new THREE.ConeGeometry(1, 1, 4, 1, true); g.translate(0, 0.5, 0);
  const a = new THREE.Color("#B98F4E"), b = new THREE.Color("#6B2F22"), P = g.attributes.position, col: number[] = [];
  for (let i = 0; i < P.count; i++) { const c = P.getY(i) > 0.5 ? b : a; col.push(c.r, c.g, c.b); }
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.deleteAttribute("uv");
  return g;
}

/** Long pointed sepal: crimson lining inside, green-brown spiny back. */
function sepalGeometry(spine: THREE.BufferGeometry) {
  const U = 8, V = 14, sheets: THREE.BufferGeometry[] = [];
  const half = (v: number) => 0.108 * Math.pow(1 - v, 0.6) * (0.86 + 0.55 * v) + 0.001;
  const bend = (v: number) => 0.045 * Math.sin(v * 3.1) - 0.07 * v * v; // tip lifts a little when spread
  for (const outside of [true, false]) {
    const s: Sheet = { pos: [], col: [], idx: [] }, c = new THREE.Color(), rim = new THREE.Color("#6F6A38");
    const a = new THREE.Color(outside ? "#6E6A34" : "#6E1238"), b = new THREE.Color(outside ? "#4F5A2C" : "#A82A62");
    for (let j = 0; j <= V; j++) for (let i = 0; i <= U; i++) {
      const v = j / V, u = (i / U) * 2 - 1, w = half(v);
      s.pos.push(u * w, v * 0.6, bend(v) - u * u * w * 0.55 + (outside ? 0.012 * (1 - v) : 0));
      c.copy(a).lerp(b, ss(v, 0.05, 0.6) * (1 - 0.35 * Math.abs(Math.cos(u * 9))));
      if (!outside) c.lerp(rim, 0.8 * ss(Math.abs(u), 0.72, 1) + 0.45 * ss(v, 0.82, 1)); // green margin and tip
      s.col.push(c.r, c.g, c.b);
      if (i < U && j < V) { const p = j * (U + 1) + i, q = p + U + 1; if (outside) s.idx.push(p, p + 1, q, p + 1, q + 1, q); else s.idx.push(p, q, p + 1, p + 1, q, q + 1); }
    }
    sheets.push(toGeometry(s));
  }
  const r = rng(61);
  for (let i = 0; i < 46; i++) {
    const v = r() ** 1.3 * 0.86, u = (r() * 2 - 1) * 0.85, w = half(v), g = spine.clone();
    g.scale(0.0038, 0.03 + r() * 0.045, 0.0038); g.rotateX(Math.PI / 2 - 0.5 + (r() - 0.5) * 0.5); g.rotateY((r() - 0.5) * 0.7);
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
    const f = frame(y), a = r() * Math.PI * 2, len = 0.03 + r() ** 2.2 * 0.09;
    d.copy(f.X).multiplyScalar(Math.cos(a)).addScaledVector(f.Z, Math.sin(a));
    p.copy(f.p).addScaledVector(d, R * 0.97);
    d.addScaledVector(f.T, 0.2 + r() * 0.5).add(s.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.45)).normalize();
    m.compose(p, q.setFromUnitVectors(up, d), s.set(0.0042 + 0.02 * len, len, 0.0042 + 0.02 * len)).toArray(out, i * 16);
    i++;
  }
  return out;
}

/** [count, closed lean, open lean, length] from heart to outside */
const LAYERS = [[8, -0.04, 0.1, 0.4], [10, -0.13, 0.38, 0.48], [11, -0.24, 0.7, 0.55]] as const;
const PETALS = LAYERS.reduce((n, l) => n + l[0], 0);

/** Geometry and materials shared by every flower in the pond. */
export function useFlowerKit(maxSpines: number) {
  const kit = useMemo(() => {
    const spine = spineGeometry();
    const petalM = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62, sheen: 0.55, sheenRoughness: 0.45, sheenColor: new THREE.Color("#BBA4F2") });
    petalM.onBeforeCompile = (s) => { // fine veins, shade deep in the flower, and a little light through the tissue
      s.uniforms.uMix = { value: mixTex };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOp; varying float vId;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOp = position; vId = instanceMatrix[3].x * 7. + instanceMatrix[3].z * 13.;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform mediump sampler3D uMix; varying vec3 vOp; varying float vId;")
        .replace("#include <color_fragment>", `#include <color_fragment>
          float vein = texture(uMix, vec3(vOp.x * 5.5, vOp.y * .22, vId)).b;
          float blotch = texture(uMix, vec3(vOp.xy * .9, vId)).r;
          diffuseColor.rgb *= mix(.66, 1.22, smoothstep(.32, .68, vein)) * mix(.84, 1.12, blotch);
          diffuseColor.rgb *= mix(.5, 1., smoothstep(.02, .42, vOp.y));`)
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * mix(.12, .34, smoothstep(.2, 1., vOp.y));");
    };
    const barkM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
    barkM.onBeforeCompile = (s) => { // mottled, slightly knobbly skin
      s.uniforms.uMix = { value: mixTex };
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vOp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvOp = position;\n#ifdef USE_INSTANCING\nvOp = instanceMatrix[3].xyz;\n#endif");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform mediump sampler3D uMix; varying vec3 vOp;")
        .replace("#include <color_fragment>", `#include <color_fragment>
          vec4 k1 = texture(uMix, vOp * .9), k2 = texture(uMix, vOp * 2.7);
          diffuseColor.rgb *= mix(.55, 1.3, smoothstep(.3, .7, k1.r * .55 + k2.b * .45));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.23, .07, .045), .4 * smoothstep(.52, .7, k1.b));
          diffuseColor.rgb *= mix(.45, 1., smoothstep(.02, .3, vOp.y)) * mix(1., .62, smoothstep(.66, .84, vOp.y));`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          { float e = .03; float h = texture(uMix, vOp * 2.2).b; normal = normalize(normal + 1.1 * vec3(h - texture(uMix, vOp * 2.2 + vec3(e, 0., 0.)).b, h - texture(uMix, vOp * 2.2 + vec3(0., e, 0.)).b, 0.)); }`);
    };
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
  useEffect(() => { // heart petals are paler, and each petal is a slightly different violet
    const c = new THREE.Color(); let n = 0;
    LAYERS.forEach(([count], l) => { for (let i = 0; i < count; i++, n++) { const j = jit[n], k = 1.28 - l * 0.16 + j[0] * 0.24; petals.current.setColorAt(n, c.setRGB(k * (1 + j[1] * 0.2 + (l ? 0 : 0.25)), k * (l ? 1 : 1.35), k)); } });
    petals.current.instanceColor!.needsUpdate = true;
  }, [jit]);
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
        o.rotation.set(lerp(a0, a1 + j[1] * 0.3, kk) + breathe * (l + 1) * 0.6, th, j[2] * 0.3 * kk);
        o.position.set(Math.sin(th) * r, -0.05, Math.cos(th) * r);
        const size = len * (1 + j[2] * 0.24); // no two petals share a width, length or curl
        o.scale.set(size * (0.98 + j[0] * 0.36), size, size * (0.95 + j[1] * 1.3)); o.updateMatrix(); petals.current.setMatrixAt(n, o.matrix);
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

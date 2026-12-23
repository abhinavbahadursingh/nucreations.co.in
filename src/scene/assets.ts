import * as THREE from "three";
import { SimplexNoise } from "three/examples/jsm/math/SimplexNoise.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng, ss } from "@/lib/math";
import type { Quality } from "@/lib/store";

/* ---------- 3D noise textures: cheap "infinite" detail for every shader ---------- */

/** rgb = gradient of a porous height field, a = the height itself. */
export let poreTex: THREE.Data3DTexture;
/** r = soft fbm, g = distance to scattered points (specks), b = fine fbm. */
export let mixTex: THREE.Data3DTexture;

function tex3(data: Uint16Array, n: number) {
  const t = new THREE.Data3DTexture(data as unknown as BufferSource as never, n, n, n);
  t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

export function buildNoise(n: number) {
  const rand = rng(7);
  const h = THREE.DataUtils.toHalfFloat;
  const grid = (c: number) => Float32Array.from({ length: c ** 3 }, () => rand());
  const lat = (g: Float32Array, c: number, x: number, y: number, z: number) => {
    x *= c; y *= c; z *= c;
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const f = (v: number) => v * v * (3 - 2 * v);
    const u = f(x - xi), v = f(y - yi), w = f(z - zi);
    const at = (i: number, j: number, k: number) => g[((zi + k) % c) * c * c + ((yi + j) % c) * c + ((xi + i) % c)];
    const l = (a: number, b: number, k: number) => a + (b - a) * k;
    return l(l(l(at(0, 0, 0), at(1, 0, 0), u), l(at(0, 1, 0), at(1, 1, 0), u), v), l(l(at(0, 0, 1), at(1, 0, 1), u), l(at(0, 1, 1), at(1, 1, 1), u), v), w);
  };
  const g4 = grid(4), g8 = grid(8), g16 = grid(16);
  const W = 6;
  const pts = Float32Array.from({ length: W ** 3 * 3 }, () => rand());
  const worley = (x: number, y: number, z: number, c: number) => {
    x *= c; y *= c; z *= c;
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let d = 9;
    for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
      const id = (((zi + k + c) % c) * c * c + ((yi + j + c) % c) * c + ((xi + i + c) % c)) * 3;
      const dx = xi + i + pts[id] - x, dy = yi + j + pts[id + 1] - y, dz = zi + k + pts[id + 2] - z;
      d = Math.min(d, dx * dx + dy * dy + dz * dz);
    }
    return Math.sqrt(d);
  };
  const N = n ** 3;
  const height = new Float32Array(N), mix = new Uint16Array(N * 4), pore = new Uint16Array(N * 4);
  for (let k = 0, i = 0; k < n; k++) for (let j = 0; j < n; j++) for (let l = 0; l < n; l++, i++) {
    const x = l / n, y = j / n, z = k / n;
    const a = lat(g4, 4, x, y, z), b = lat(g8, 8, x, y, z), c = lat(g16, 16, x, y, z);
    const w = worley(x, y, z, W);
    mix[i * 4] = h(a * 0.6 + b * 0.28 + c * 0.12);
    mix[i * 4 + 1] = h(w);
    mix[i * 4 + 2] = h(b * 0.4 + c * 0.6);
    mix[i * 4 + 3] = h(1);
    height[i] = Math.min(w, 0.62) * 0.9 + c * 0.35 + b * 0.25;
  }
  const at = (x: number, y: number, z: number) => height[((z + n) % n) * n * n + ((y + n) % n) * n + ((x + n) % n)];
  const e = n / 2 / 16;
  for (let k = 0, i = 0; k < n; k++) for (let j = 0; j < n; j++) for (let l = 0; l < n; l++, i++) {
    pore[i * 4] = h((at(l + 1, j, k) - at(l - 1, j, k)) * e);
    pore[i * 4 + 1] = h((at(l, j + 1, k) - at(l, j - 1, k)) * e);
    pore[i * 4 + 2] = h((at(l, j, k + 1) - at(l, j, k - 1)) * e);
    pore[i * 4 + 3] = h(height[i]);
  }
  mixTex = tex3(mix, n);
  poreTex = tex3(pore, n);
}

/* ---------- Makhana geometry ---------- */

const sphere = (detail: number) => {
  const g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute("uv"); g.deleteAttribute("normal");
  return mergeVertices(g, 1e-4);
};

/**
 * A popped seed is close to a ball, but lopsided: broad soft swellings, a few shallow folds
 * where lobes met, one flatter side, and a patch of husk left at one end.
 */
export function makhanaGeometry(seed: number, detail: number) {
  const r = rng(seed * 101 + 3);
  const sn = new SimplexNoise({ random: r });
  const n = (x: number, y: number, z: number) => sn.noise3d(x, y, z);
  const o = r() * 20;
  const squash = new THREE.Vector3(1 + (r() - 0.5) * 0.22, 0.9 + (r() - 0.5) * 0.16, 1 + (r() - 0.5) * 0.18);
  const pole = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
  const flat = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
  const g = sphere(detail);
  const P = g.attributes.position as THREE.BufferAttribute;
  const dir = new Float32Array(P.count * 3), cav = new Float32Array(P.count), hp = new Float32Array(P.count), dly = new Float32Array(P.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).normalize();
    dir.set([v.x, v.y, v.z], i * 3);
    const { x, y, z } = v;
    const wx = x + 0.1 * n(x * 1.6 + 9, y * 1.6, z * 1.6 + o), wy = y + 0.1 * n(x * 1.6, y * 1.6 + 5, z * 1.6 + o);
    const low = n(x * 1.05 + o, y * 1.05, z * 1.05);
    const fold = Math.abs(n(wx * 1.45, wy * 1.45 + o, z * 1.45));
    const crease = 1 - ss(fold, 0, 0.13);
    const mid = n(x * 3.6, y * 3.6 + o, z * 3.6);
    const fine = n(x * 9, y * 9, z * 9 + o);
    let rad = 0.96 + 0.085 * low + 0.04 * ss(fold, 0, 0.45) - 0.008 * crease + 0.011 * mid + 0.0025 * fine;
    const d = v.dot(flat);
    rad *= 1 - 0.16 * ss(d, 0.55, 1);
    const q = v.dot(pole);
    rad *= 1 - 0.1 * ss(q, 0.86, 1);
    P.setXYZ(i, x * rad * squash.x, y * rad * squash.y, z * rad * squash.z);
    cav[i] = crease;
    hp[i] = ss(q, 0.45, 0.98);
    dly[i] = 0.5 + 0.5 * n(x * 1.7 + 3, y * 1.7, z * 1.7 + o);
  }
  g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
  g.setAttribute("aCav", new THREE.BufferAttribute(cav, 1));
  g.setAttribute("aPole", new THREE.BufferAttribute(hp, 1));
  g.setAttribute("aDelay", new THREE.BufferAttribute(dly, 1));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Snap one side of a makhana onto a rough plane, to show it bitten in half. */
export function halfGeometry(src: THREE.BufferGeometry, side: 1 | -1) {
  const g = src.clone();
  const sn = new SimplexNoise({ random: rng(5) });
  const P = g.attributes.position as THREE.BufferAttribute;
  const cav = g.attributes.aCav as THREE.BufferAttribute;
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i), z = P.getZ(i);
    const edge = 0.07 * sn.noise3d(y * 2.2, z * 2.2, 1) + 0.045 * sn.noise3d(y * 7, z * 7, 4);
    if (P.getX(i) * side < edge * side) { P.setX(i, edge); cav.setX(i, 0.35); (g.attributes.aPole as THREE.BufferAttribute).setX(i, 0); }
  }
  g.computeVertexNormals();
  return g;
}

/** Raw makhana seed: small, round, a touch flattened, with a pale scar on top. */
export function seedGeometry(detail: number) {
  const g = sphere(detail);
  const sn = new SimplexNoise({ random: rng(11) });
  const P = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).normalize();
    const k = 1 + 0.035 * sn.noise3d(v.x * 1.3, v.y * 1.3, v.z * 1.3) + 0.012 * sn.noise3d(v.x * 5, v.y * 5, v.z * 5) + 0.05 * ss(v.y, 0.93, 1);
    P.setXYZ(i, v.x * k, v.y * k * 0.93, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

/** The same seed, cut into shards that fly apart in the vertex shader. */
export function shardGeometry(detail: number) {
  const src = seedGeometry(detail).toNonIndexed();
  const r = rng(23);
  const sn = new SimplexNoise({ random: r });
  const C = Array.from({ length: 17 }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / 17, a = i * 2.39996 + r() * 0.7, s = Math.sqrt(1 - y * y);
    return new THREE.Vector3(Math.cos(a) * s, y, Math.sin(a) * s);
  });
  const R = C.map(() => [r() - 0.5, r() - 0.5, r() - 0.5, r()]);
  const P = src.attributes.position, N = src.attributes.normal;
  const w = new THREE.Vector3();
  const pos: number[] = [], nor: number[] = [], cen: number[] = [], rnd: number[] = [], edge: number[] = [];
  /** Distance to every shard centre, warped so the cracks wander. */
  const dists = (i: number) => {
    w.fromBufferAttribute(P, i).normalize();
    const { x, y, z } = w;
    w.x += 0.16 * sn.noise3d(x * 3, y * 3, z * 3) + 0.04 * sn.noise3d(x * 8, y * 8, z * 8);
    w.y += 0.16 * sn.noise3d(x * 3 + 7, y * 3, z * 3) + 0.04 * sn.noise3d(x * 8 + 7, y * 8, z * 8);
    return C.map((c) => c.distanceTo(w));
  };
  for (let f = 0; f < P.count; f += 3) {
    const D = [dists(f), dists(f + 1), dists(f + 2)];
    const own = new Set(D.map((d) => d.indexOf(Math.min(...d))));
    // A triangle on a border belongs to each neighbour; the shader trims it along edge = 0, so cuts are clean curves.
    for (const id of own) for (let k = 0; k < 3; k++) {
      pos.push(P.getX(f + k), P.getY(f + k), P.getZ(f + k)); nor.push(N.getX(f + k), N.getY(f + k), N.getZ(f + k));
      cen.push(C[id].x, C[id].y, C[id].z); rnd.push(...R[id]);
      edge.push(Math.min(...D[k].filter((_, j) => j !== id)) - D[k][id]);
    }
  }
  const g = new THREE.BufferGeometry();
  const at = (n: string, v: number[], c: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(v, c));
  at("position", pos, 3); at("normal", nor, 3); at("aShard", cen, 3); at("aRand", rnd, 4); at("aEdge", edge, 1);
  return g;
}

/* ---------- Shared library, filled in by the loader ---------- */

export const G = {
  lo: [] as THREE.BufferGeometry[],
  hi: null as unknown as THREE.BufferGeometry,
  hi2: null as unknown as THREE.BufferGeometry,
  half: [] as THREE.BufferGeometry[],
  seed: null as unknown as THREE.BufferGeometry,
  shard: null as unknown as THREE.BufferGeometry,
};
export const M = {
  puff: null as unknown as THREE.MeshStandardMaterial,
  hero: null as unknown as THREE.MeshStandardMaterial,
  seed: null as unknown as THREE.MeshStandardMaterial,
  shard: null as unknown as THREE.MeshStandardMaterial,
};
export const heroU = { uPuff: { value: 0 }, uHot: { value: 0 } };
export const shardU = { uBurst: { value: 0 }, uCrack: { value: 0 }, uHeat: { value: 0 }, uTime: { value: 0 } };

/** Each step is real work, so the loader's progress is real too. */
export function buildSteps(q: Quality): (() => void)[] {
  return [
    () => buildNoise(q.noise),
    ...[1, 2, 3, 4, 5].map((s) => () => { G.lo[s - 1] = makhanaGeometry(s, q.loDetail); }),
    () => { G.hi = makhanaGeometry(2, q.hiDetail); },
    () => { G.hi2 = makhanaGeometry(4, q.hiDetail); G.half = [halfGeometry(G.hi2, 1), halfGeometry(G.hi2, -1)]; },
    () => { G.seed = seedGeometry(q.tier === "low" ? 6 : 10); G.shard = shardGeometry(q.tier === "low" ? 22 : 38); },
    () => { M.puff = puffMaterial(false); M.hero = puffMaterial(true); M.seed = seedMaterial(false); M.shard = seedMaterial(true); },
  ];
}

/* ---------- Materials ---------- */

export function puffMaterial(morph: boolean) {
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.93, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uPore: { value: poreTex }, uMix: { value: mixTex } }, morph ? heroU : {});
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
        attribute float aCav; attribute float aPole;
        varying vec3 vOp; varying float vCav; varying float vPole; varying mat3 vO2V;
        ${morph ? "attribute vec3 aDir; attribute float aDelay; uniform float uPuff; float lobe;" : ""}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        ${morph ? `lobe = smoothstep(aDelay * .22, aDelay * .22 + .78, uPuff);
        objectNormal = normalize(mix(aDir, normal, lobe));` : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vOp = position; vCav = aCav; vPole = aPole;
        vO2V = normalMatrix;
        #ifdef USE_INSTANCING
          vO2V = normalMatrix * mat3(instanceMatrix);
        #endif
        ${morph ? "transformed = mix(aDir * .5, position * (1. + .1 * sin(lobe * 3.1416)), lobe);" : ""}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform mediump sampler3D uPore; uniform mediump sampler3D uMix;
        varying vec3 vOp; varying float vCav; varying float vPole; varying mat3 vO2V;
        ${morph ? "uniform float uHot;" : ""}
        float vHusk;`)
      .replace("#include <color_fragment>", `
        vec4 mA = texture(uMix, vOp * .37 + .13), mB = texture(uMix, vOp * .8);
        float speck = smoothstep(.3, .2, mB.g + (mB.b - .5) * .5) * smoothstep(.44, .54, mA.r);
        float tiny = smoothstep(.24, .15, texture(uMix, vOp * 1.55 + .4).g) * smoothstep(.36, .5, mA.r);
        float patchy = smoothstep(.66, .8, vPole * .52 + mB.b * .42 + mA.r * .22);
        float seam = vCav * smoothstep(.5, .7, mA.r) * smoothstep(.42, .62, mB.b);
        vHusk = clamp(max(max(speck, patchy * .95), max(seam * .75, tiny * .75)), 0., 1.);
        vec3 cream = mix(vec3(.95, .9, .8), vec3(.86, .73, .54), vCav * .55 + smoothstep(.5, .78, mA.r) * .22);
        vec3 husk = mix(vec3(.33, .1, .04), vec3(.13, .035, .015), smoothstep(.35, .7, mB.b));
        diffuseColor.rgb *= mix(cream, husk, vHusk * .92);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          vec4 p1 = texture(uPore, vOp * .85), p2 = texture(uPore, vOp * 2.3 + .3);
          vec3 g = p1.xyz * .055 + p2.xyz * .06;
          vec3 gv = (vO2V * g) / max(length(vO2V[0]), 1e-4);
          normal = normalize(normal - (gv - dot(gv, normal) * normal));
          diffuseColor.rgb *= mix(.88, 1.04, smoothstep(.35, .85, p1.a * .5 + p2.a * .5));
        }`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        ${morph ? "totalEmissiveRadiance += uHot * mix(vec3(1., .42, .1), vec3(1.3, .4, .05), vCav);" : ""}`);
  };
  m.customProgramCacheKey = () => (morph ? "puff-morph" : "puff");
  return m;
}

export function seedMaterial(shard: boolean) {
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.4, side: shard ? THREE.DoubleSide : THREE.FrontSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uMix: { value: mixTex }, uPore: { value: poreTex } }, shard ? shardU : {});
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
        varying vec3 vOp;
        ${shard ? `attribute vec3 aShard; attribute vec4 aRand; attribute float aEdge; varying float vEdge;
        uniform float uBurst; uniform float uCrack;
        vec3 spin(vec3 p) {
          vec3 k = normalize(aRand.xyz + .001); float a = uBurst * (3. + 7. * aRand.w);
          return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1. - cos(a));
        }` : ""}`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        ${shard ? "objectNormal = spin(objectNormal);" : ""}`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vOp = position;
        ${shard ? `vEdge = aEdge;
        vec3 c = aShard * .95;
        float shrink = 1. - smoothstep(.72, 1., uBurst);
        transformed = c * (1. + uCrack * .035) + spin(position - c) * shrink
          + aShard * uBurst * (2.6 + 3.4 * aRand.w) + vec3(0., .7 * uBurst - 1.8 * uBurst * uBurst, uBurst * 1.2);` : ""}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform mediump sampler3D uMix; uniform mediump sampler3D uPore; varying vec3 vOp;
        ${shard ? "varying float vEdge; uniform float uBurst, uCrack, uHeat, uTime;" : ""}`)
      .replace("#include <color_fragment>", `
        vec4 mA = texture(uMix, vOp * .42), mB = texture(uMix, vOp * 1.3 + .2);
        float mott = smoothstep(.38, .68, mA.r * .7 + mB.b * .3);
        vec3 sc = mix(vec3(.022, .011, .008), vec3(.12, .045, .022), mott);
        sc = mix(sc, vec3(.3, .16, .08), smoothstep(.15, .05, mB.g) * .45);
        sc = mix(sc, vec3(.36, .24, .14), smoothstep(.91, .96, vOp.y));
        ${shard ? "if (!gl_FrontFacing) sc = mix(vec3(.42, .23, .11), vec3(.62, .42, .25), mB.b);" : ""}
        diffuseColor.rgb *= sc;`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = mix(.3, .62, mB.b);`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        ${shard ? `float flick = .8 + .2 * sin(uTime * 9. + vOp.x * 5. + vOp.y * 3.);
        float live = 1. - smoothstep(.0, .45, uBurst);
        if (vEdge < 0.) discard;
        float vein = smoothstep(.02 + .06 * uCrack, .0, vEdge) * smoothstep(0., .25, uCrack);
        float ember = smoothstep(.62 - uHeat * .34, .85, mA.r * .75 + mB.b * .25);
        totalEmissiveRadiance += live * flick * (vein * vec3(3.4, 1.35, .22) + ember * uHeat * vec3(1.1, .2, .025));
        totalEmissiveRadiance += live * uHeat * uHeat * vec3(.11, .02, .004);` : ""}`);
  };
  m.customProgramCacheKey = () => (shard ? "seed-shard" : "seed");
  return m;
}

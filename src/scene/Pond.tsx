"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { S } from "@/lib/store";
import type { Quality } from "@/lib/store";
import { clamp, lerp, rm, rng, ss } from "@/lib/math";
import { mixTex } from "./assets";
import { MakhanaFlower, useFlowerKit } from "./Flower";
import { OUT } from "./glsl";
import { BED, colBot, colTop } from "./world";

/* ---------------- Makhana pads ---------------- */

/** Colour and height of a quilted leaf: veins fork outwards from the centre, and the skin puffs up between them. */
function padTextures(size: number) {
  const mk = () => { const c = document.createElement("canvas"); c.width = c.height = size; return c; };
  const cc = mk(), hc = mk(), cx = cc.getContext("2d")!, hx = hc.getContext("2d")!;
  const ci = cx.createImageData(size, size), hi = hx.createImageData(size, size);
  const hash = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  for (let y = 0, k = 0; y < size; y++) for (let x = 0; x < size; x++, k += 4) {
    const px = (x / size - 0.5) / 0.49, py = (y / size - 0.5) / 0.49, r = Math.hypot(px, py);
    const a = (Math.atan2(py, px) / (Math.PI * 2) + 1) % 1, wob = 0.012 * Math.sin(r * 17 + a * 31.4159) * r;
    // each vein forks in two at r = .24 and again at r = .56
    const across = (n: number) => Math.abs(Math.sin(Math.PI * n * (a + wob)));
    const lvl = r < 0.24 ? 9 : r < 0.56 ? 18 : 36, cell = Math.floor((((a + wob) % 1) + 1) % 1 * lvl);
    const da = across(lvl), arc = (r * 6.283) / lvl; // arc: cell width, so puffs stay roughly square
    const step = r < 0.24 ? 0.11 : r < 0.56 ? 0.135 : 0.13, dr = Math.abs(Math.sin(Math.PI * (r / step + hash(cell + lvl) * 0.9)));
    const puff = Math.pow(da, 0.75) * Math.pow(dr, 0.7);
    const main = ss(across(9) * r, 0.05, 0.012) * ss(r, 1.02, 0.75), fork = ss(da * arc, 0.028, 0.008), rung = ss(dr * step, 0.024, 0.006);
    const vein = clamp(Math.max(main, fork * 0.75, rung * 0.5));
    const blot = 0.5 + 0.5 * Math.sin(px * 5 + 1.3) * Math.sin(py * 4.3 + px * 2), yel = clamp(ss(r, 0.55, 1) * (0.25 + 0.75 * blot) + 0.35 * ss(r, 0.14, 0));
    const lum = 0.72 + 0.34 * puff, red = ss(r, 0.955, 1) * 0.45;
    const mix = (g: number, yl: number, v: number, e: number) => lerp(lerp(lerp(g, yl, yel * 0.75) * lum, v, vein * 0.62), e, red);
    ci.data[k] = mix(95, 176, 196, 120); ci.data[k + 1] = mix(168, 192, 214, 84); ci.data[k + 2] = mix(46, 58, 118, 40); ci.data[k + 3] = 255;
    hi.data[k] = hi.data[k + 1] = hi.data[k + 2] = 255 * clamp(puff * 0.9 * ss(r, 1, 0.9)); hi.data[k + 3] = 255;
  }
  cx.putImageData(ci, 0, 0); hx.putImageData(hi, 0, 0);
  const map = new THREE.CanvasTexture(cc), bump = new THREE.CanvasTexture(hc);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = bump.anisotropy = 8;
  return { map, bump };
}
/** With `hole`, the pad is torn open around a stalk of that radius: a ragged edge with raised lips. */
function padGeometry(hole = 0) {
  const A = hole ? 88 : 60, R = hole ? 16 : 9;
  const tear = (a: number) => hole * (1.12 + 0.16 * Math.sin(a * 5 + 1) + 0.12 * Math.sin(a * 13) + 0.1 * Math.sin(a * 23 + 2));
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
    const a = (i / A) * Math.PI * 2, r = lerp(hole && tear(a), 1, (j / R) ** (hole ? 1.6 : 1));
    const lip = hole && 0.075 * Math.exp(-(r - tear(a)) * 16) * (0.65 + 0.5 * Math.sin(a * 9 + 1));
    const wav = 1 + 0.014 * Math.sin(a * 5) + 0.008 * Math.sin(a * 11);
    const x = Math.cos(a) * r * wav, z = Math.sin(a) * r * wav;
    pos.push(x, 0.015 + 0.05 * Math.pow(r, 7) + 0.012 * Math.sin(a * 7) * r * r - 0.004 * (1 - r) * (1 - r) + lip, z);
    uv.push(0.5 + Math.cos(a) * r * 0.49, 0.5 + Math.sin(a) * r * 0.49);
    if (i < A && j < R) { const p = j * (A + 1) + i, q = p + A + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal as THREE.BufferAttribute, p = new THREE.Vector3(), n2 = new THREE.Vector3();
  for (let j = 0; j <= R; j++) { // the circle closes on itself, so share normals across the join
    const m = j * (A + 1), l = m + A; p.fromBufferAttribute(N, m).add(n2.fromBufferAttribute(N, l)).normalize();
    N.setXYZ(m, p.x, p.y, p.z); N.setXYZ(l, p.x, p.y, p.z);
  }
  const tint = (x: THREE.BufferGeometry, c: number[]) => { x.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: x.attributes.position.count }, () => c).flat(), 3)); return x; };
  const r = rng(29), parts = [tint(g, [1, 1, 1])];
  for (let i = 0; i < 34; i++) { // a few small dark thorns, sitting on the veins
    const a = (Math.floor(r() * 18) / 18) * Math.PI * 2, d = lerp(Math.max(0.3, hole * 1.9), 0.9, r()), t = new THREE.ConeGeometry(0.0075, 0.04 + r() * 0.025, 4, 1, true);
    t.rotateX((r() - 0.5) * 0.6); t.translate(Math.cos(a) * d, 0.035, Math.sin(a) * d); parts.push(tint(t, [0.16, 0.07, 0.04]));
  }
  return mergeGeometries(parts)!;
}
/** x, z, radius, turn. Kept clear of the camera's path down the middle. */
const PADS = [[-1.25, 0.5, 0.95, 0.4], [1.2, -0.35, 1.05, 2.2], [0.35, 1.45, 0.72, 4.1], [-0.5, -1.7, 0.85, 1.2], [2.55, 1.1, 0.8, 5.2], [-2.9, -1.2, 1.1, 3.3], [3.3, -2.3, 1.2, 0.9], [-4.6, 0.8, 0.9, 5.5], [1.5, -4.6, 1.15, 2.7], [-2.1, -5, 1.3, 1.6], [5.3, 0.1, 1.05, 3.9], [-6.2, -3.6, 1.35, 0.2], [6.3, -5.2, 1.4, 4.6], [-3.4, 2.7, 0.62, 2.4], [3.9, 3.2, 0.7, 1.1], [0.4, -8.5, 1.5, 0.6], [-6, -9, 1.6, 3.1], [5, -10, 1.6, 5.8]] as const;

/** The three flowers. Each stands in its own pad, because the plant pushes its bud up through the leaf. */
const FLOWERS = [
  { x: 0.5, z: 0, pad: 0.95, padTurn: 3.4, scale: 1.2, bloom: [0.7, 4.3], turn: 0.12, lean: [0, -0.03] as [number, number] },
  { x: 3.5, z: -5.6, pad: 1.1, padTurn: 1.1, scale: 1.1, bloom: [1.6, 5], turn: -0.75, lean: [0.03, 0.06] as [number, number] },
  { x: -1.9, z: -2.6, pad: 0.9, padTurn: 5, scale: 0.88, bloom: [1.2, 4.8], turn: 0.9, lean: [0, 0.08] as [number, number] },
];
const STALK = 0.15;

/* ---------------- Water ---------------- */

const RIP = 6;
export const ripples = Array.from({ length: RIP }, () => new THREE.Vector4(0, 0, -99, 0));

const WAVES = /* glsl */ `
uniform mediump sampler3D uMix; uniform float uT; uniform vec4 uRip[${RIP}];
float wh(vec2 p) {
  return texture(uMix, vec3(p * vec2(.045, .07), uT * .014)).r * 1.5 + texture(uMix, vec3(p.yx * vec2(.16, .11) + .3, uT * .03)).r * .45;
}
vec2 wn(vec2 p) {
  float e = .12, h = wh(p);
  vec2 g = vec2(wh(p + vec2(e, 0.)) - h, wh(p + vec2(0., e)) - h) / e;
  for (int i = 0; i < ${RIP}; i++) {
    vec2 d = p - uRip[i].xy; float r = length(d) + 1e-3, a = uT - uRip[i].z;
    float w = exp(-pow((r - a * .85) * 3.2, 2.)) * exp(-a * .9) * uRip[i].w * step(0., a);
    g += d / r * cos((r - a * .85) * 15.) * w;
  }
  float r = length(p) + 1e-3;
  g += p / r * cos(r * 7. - uT * 1.7) * .05 * exp(-r * .42);
  return g;
}`;

export function Pond({ q }: { q: Quality }) {
  const root = useRef<THREE.Group>(null!);
  const pads = useRef<THREE.InstancedMesh>(null!);
  const { camera, size } = useThree();
  const heroX = size.width > size.height ? FLOWERS[0].x : 0; // centred on phones, right of the title on wide screens
  const spines = q.tier === "low" ? [1200, 260, 300] : [2400, 560, 700];
  const kit = useFlowerKit(spines[0]);
  const bloomed = useRef(0); // seconds since the loader cleared; each bud opens in its own window
  const hosts = useRef<(THREE.Group | null)[]>([]);
  const padG = useMemo(() => padGeometry(), []);
  const tornG = useMemo(() => FLOWERS.map((f) => padGeometry((STALK * f.scale) / f.pad)), []);
  const padM = useMemo(() => {
    const { map, bump } = padTextures(q.tier === "low" ? 512 : 896);
    return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 3.6, vertexColors: true, side: THREE.DoubleSide, roughness: 0.4 });
  }, [q]);
  useEffect(() => () => { padM.map?.dispose(); padM.bumpMap?.dispose(); padM.dispose(); }, [padM]);
  const stems = useMemo(() => {
    const r = rng(8);
    const gs = PADS.slice(0, 12).map(([x, z], i) => {
      const c = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4].map((k) => new THREE.Vector3(x + (k ? (r() - 0.5) * 1.1 : 0), (-k / 4) * -BED * 1.0 - 0.02, z + (k ? (r() - 0.5) * 1.1 : 0) - (i % 3) * k * 0.2)));
      return new THREE.TubeGeometry(c, 40, 0.028 + 0.012 * r(), 6);
    });
    const c = new THREE.CatmullRomCurve3([[heroX, -0.3, 0], [heroX * 0.8, -3, -0.2], [-0.35, -7, -0.7], [-0.7, -11, -1.6], [-0.9, BED, -2.4]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
    gs.push(new THREE.TubeGeometry(c, 60, 0.05, 8));
    FLOWERS.slice(1).forEach((f, i) => gs.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-0.3, -3, -8, BED].map((y, k) => new THREE.Vector3(f.x + Math.sin(k * 1.7 + i) * 0.3 * Math.min(k, 1), y, f.z - k * 0.4))), 40, 0.045, 6)));
    return mergeGeometries(gs)!;
  }, [heroX]);

  const shared = useMemo(() => ({ uT: { value: 0 } }), []);
  const water = useMemo(() => {
    const w = new Reflector(new THREE.PlaneGeometry(90, 90), {
      textureWidth: q.reflect, textureHeight: q.reflect, clipBias: 0.002, multisample: q.tier === "high" ? 4 : 0,
      shader: {
        name: "Pond",
        uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uMix: { value: null }, uT: { value: 0 }, uRip: { value: ripples }, uDip: { value: 0 }, uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() } },
        vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
          void main() { vUv = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: `${WAVES}
          uniform sampler2D tDiffuse; uniform float uDip; uniform vec3 uTop, uBot; varying vec4 vUv; varying vec3 vW;
          void main() {
            vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
            vec2 g = wn(vW.xz) * mix(1., .25, smoothstep(4., 26., dist));
            vec3 N = normalize(vec3(-g.x * .5, 1., -g.y * .5));
            vec2 uv = vUv.xy / vUv.w + N.xz * vec2(.1, .16) * vec2(1., -1.);
            vec3 refl = texture2D(tDiffuse, clamp(uv, .002, .998)).rgb;
            float F = mix(.16, .95, pow(1. - clamp(dot(N, V), 0., 1.), 2.6));
            vec3 body = mix(vec3(.012, .085, .066), vec3(.05, .2, .15), smoothstep(.3, .9, texture(uMix, vec3(vW.xz * .03, uT * .01)).r));
            vec3 c = mix(body, refl, F);
            c = mix(c, vec3(.95, .78, .67), .8 * smoothstep(9., 42., dist));
            c = mix(c, mix(uTop, uBot, .5), uDip);
            gl_FragColor = vec4(c, 1.);
            ${OUT}
          }`,
      },
    });
    const u = (w.material as THREE.ShaderMaterial).uniforms;
    u.uMix.value = mixTex; u.uRip.value = ripples; u.uT = shared.uT;
    w.rotation.x = -Math.PI / 2;
    return w;
  }, [q, shared]);
  useEffect(() => () => water.dispose(), [water]);
  useEffect(() => () => { [padG, ...tornG, stems].forEach((g) => g.dispose()); }, [padG, tornG, stems]);

  const underM = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true,
    uniforms: { uMix: { value: mixTex }, uT: shared.uT, uRip: { value: ripples }, uTop: { value: new THREE.Color() }, uA: { value: 1 } },
    vertexShader: `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${WAVES} uniform vec3 uTop; uniform float uA; varying vec3 vW;
      void main() {
        vec3 V = vW - cameraPosition; float d = length(V); V /= d;
        vec2 g = wn(vW.xz);
        float win = smoothstep(.25, .85, V.y + (g.x + g.y) * .22);
        float ca = pow(clamp(1. - abs(g.x + g.y) * 2.4, 0., 1.), 5.);
        vec3 c = mix(uTop * 1.15, vec3(.82, .93, .78), win * .75) + ca * .22 * vec3(.7, 1., .8);
        gl_FragColor = vec4(c, uA * exp(-d * .075));
        ${OUT}
      }`,
  }), [shared]);

  const mist = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uMix: { value: mixTex }, uT: shared.uT, uA: { value: 1 } },
    vertexShader: `varying vec2 vU; varying vec3 vW; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform mediump sampler3D uMix; uniform float uT, uA; varying vec2 vU; varying vec3 vW;
      void main() {
        float n = texture(uMix, vec3(vW.x * .035 + uT * .006 + vW.z * .3, vW.y * .16 - uT * .004, uT * .008)).r;
        float a = smoothstep(.36, .74, n) * smoothstep(0., .22, vU.y) * smoothstep(1., .25, vU.y) * smoothstep(0., .2, vU.x) * smoothstep(1., .8, vU.x);
        gl_FragColor = vec4(vec3(1., .9, .82), a * .62 * uA);
        ${OUT}
      }`,
  }), [shared]);

  const o = useMemo(() => new THREE.Object3D(), []);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const lastRip = useRef({ t: 0, i: 0, x: 0, y: 0 });

  useFrame((_, raw) => {
    const t = S.t;
    root.current.visible = t < 2.05 || S.warm;
    if (!root.current.visible) return;
    const time = (shared.uT.value += Math.min(raw, 0.05));
    if (S.ready) bloomed.current += Math.min(raw, 0.05);
    const u = (water.material as THREE.ShaderMaterial).uniforms;
    const cy = camera.position.y;
    water.visible = cy > 0 || S.warm;
    u.uDip.value = 1 - ss(cy, 0.05, 0.95);
    u.uTop.value.setRGB(...(colTop(Math.max(t, 0.9)) as [number, number, number]));
    u.uBot.value.setRGB(...(colBot(Math.max(t, 0.9)) as [number, number, number]));
    underM.uniforms.uTop.value.copy(u.uTop.value);
    underM.uniforms.uA.value = clamp(-cy * 2.5);
    mist.uniforms.uA.value = ss(cy, 0.3, 1.5);
    PADS.forEach(([x, z, r, a], i) => {
      o.position.set(x + Math.sin(time * 0.23 + i) * 0.05, Math.sin(time * 0.8 + i * 1.7) * 0.012 + 0.012, z + Math.cos(time * 0.19 + i * 2) * 0.05);
      o.rotation.set(Math.sin(time * 0.7 + i) * 0.014, a + Math.sin(time * 0.11 + i) * 0.06, Math.cos(time * 0.6 + i * 3) * 0.014);
      o.scale.setScalar(r); o.updateMatrix(); pads.current.setMatrixAt(i, o.matrix);
    });
    pads.current.instanceMatrix.needsUpdate = true;
    FLOWERS.forEach((f, i) => { // pad and flower drift together, so the tear never opens a gap
      const g = hosts.current[i]!, k = i + 20;
      g.position.set((i ? f.x : heroX) + Math.sin(time * 0.23 + k) * 0.03, 0, f.z + Math.cos(time * 0.19 + k * 2) * 0.03);
      g.children[0].position.y = 0.07 + Math.sin(time * 0.8 + k * 1.7) * 0.01;
      g.children[0].rotation.set(Math.sin(time * 0.7 + k) * 0.01, f.padTurn, Math.cos(time * 0.6 + k * 3) * 0.01);
    });
    const L = lastRip.current;
    if (t < 0.7 && S.pointerSeen && time - L.t > 0.16 && Math.hypot(S.mx - L.x, S.my - L.y) > 0.03) {
      ray.setFromCamera(hit.set(S.mx, S.my, 0) as unknown as THREE.Vector2, camera);
      if (ray.ray.intersectPlane(plane, hit) && hit.distanceTo(camera.position) < 16) {
        ripples[L.i].set(hit.x, hit.z, time, 0.6); L.i = (L.i + 1) % RIP; L.t = time; L.x = S.mx; L.y = S.my;
      }
    }
  });

  return (
    <group ref={root}>
      <primitive object={water} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01} material={underM} renderOrder={2}><planeGeometry args={[70, 70]} /></mesh>
      {FLOWERS.map((f, i) => (
        <group key={i} ref={(g) => { hosts.current[i] = g; }}>
          <mesh geometry={tornG[i]} material={padM} scale={f.pad} castShadow receiveShadow />
          <MakhanaFlower kit={kit} phase={i} spines={spines[i]} scale={f.scale} turn={f.turn} lean={f.lean} open={() => rm(bloomed.current, f.bloom[0], f.bloom[1])} />
        </group>
      ))}
      <instancedMesh ref={pads} args={[padG, padM, PADS.length]} receiveShadow frustumCulled={false} />
      <mesh geometry={stems}><meshStandardMaterial color="#4B7446" roughness={0.8} /></mesh>
      {[[-2.5, 0.9, -3], [3, 1, -6], [-4, 1.3, -10], [4, 1.7, -16]].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} material={mist} renderOrder={3 - i}><planeGeometry args={[18 + i * 7, 2.6 + i * 0.7]} /></mesh>
      ))}
    </group>
  );
}

"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { S } from "@/lib/store";
import type { Quality } from "@/lib/store";
import { clamp, damp, lerp, outCubic, rm, ss } from "@/lib/math";
import { colFog, colKey, colRim, fogDen, KEYS, power } from "./world";
import { shardU } from "./assets";

/** Current point of interest, shared with depth of field and the backdrop glow. */
export const focus = { p: new THREE.Vector3(), dx: 0, dy: 0, dist: 8 };

export function CameraRig() {
  const { camera, size } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const look = useMemo(() => new THREE.Vector3(), []);
  const off = useMemo(() => new THREE.Vector3(), []);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    S.t = damp(S.t, S.target, 7, dt);
    if (Math.abs(S.t - S.target) < 1e-5) S.t = S.target;
    S.px = damp(S.px, S.mx, 3, dt);
    S.py = damp(S.py, S.my, 3, dt);
    if (S.ready) S.reveal = Math.min(1, S.reveal + dt / 3.4);
    shardU.uTime.value += dt;

    const t = S.t;
    let i = 0;
    while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const k = a.lin ? rm(t, a.t, b.t) : ss(t, a.t, b.t);
    const port = clamp((1.25 - size.width / size.height) / 0.75);
    look.set(lerp(a.look[0], b.look[0], k), lerp(a.look[1], b.look[1], k), lerp(a.look[2], b.look[2], k));
    off.set(lerp(a.off[0], b.off[0], k), lerp(a.off[1], b.off[1], k), lerp(a.off[2], b.off[2], k));
    off.multiplyScalar(lerp(1, lerp(a.pm, b.pm, k), port));

    // slow push-in while the flower opens
    const intro = 1 - outCubic(S.reveal);
    off.z += intro * 2.2; off.y += intro * 0.5;

    const d = off.length();
    // heat tremble, then the recoil of the pop
    const tr = ss(t, 2.2, 2.4) * (1 - ss(t, 2.4, 2.46)) * 0.012 + ss(t, 2.4, 2.41) * (1 - ss(t, 2.42, 2.52)) * 0.035;
    const T = shardU.uTime.value;
    cam.position.copy(look).add(off);
    cam.position.x += S.px * d * 0.045 + Math.sin(T * 61) * tr * d;
    cam.position.y += S.py * d * 0.025 + Math.sin(T * 53 + 1) * tr * d;
    cam.lookAt(look);

    const dx = lerp(lerp(a.land[0], b.land[0], k), lerp(a.port[0], b.port[0], k), port);
    const dy = lerp(lerp(a.land[1], b.land[1], k), lerp(a.port[1], b.port[1], k), port);
    const W = size.width, H = size.height;
    cam.setViewOffset(W, H, -dx * W, (dy + S.over) * H, W, H);
    cam.updateMatrixWorld();
    focus.p.copy(look); focus.dx = dx; focus.dy = dy + S.over; focus.dist = d;
  }, -10);
  return null;
}

export function Lights({ q }: { q: Quality }) {
  const key = useRef<THREE.DirectionalLight>(null!);
  const rim = useRef<THREE.DirectionalLight>(null!);
  const { scene } = useThree();
  const fog = useMemo(() => new THREE.FogExp2("#ffffff", 0), []);
  scene.fog = fog;

  useFrame(() => {
    const t = S.t, [a, b, e] = power(t);
    key.current.intensity = a; rim.current.intensity = b;
    scene.environmentIntensity = e;
    key.current.color.setRGB(...(colKey(t) as [number, number, number]));
    rim.current.color.setRGB(...(colRim(t) as [number, number, number]));
    fog.color.setRGB(...(colFog(t) as [number, number, number]));
    fog.density = fogDen(t)[0];
    for (const [l, x, y, z] of [[key.current, -3.6, 6.5, 4.6], [rim.current, 4.5, 2.2, -4.5]] as const) {
      l.position.set(focus.p.x + x, focus.p.y + y, focus.p.z + z);
      l.target.position.copy(focus.p);
      l.target.updateMatrixWorld();
    }
  }, -9);

  return (
    <>
      <directionalLight ref={key} castShadow shadow-mapSize={[q.shadow, q.shadow]} shadow-bias={-0.0006} shadow-normalBias={0.03} shadow-radius={5}
        shadow-camera-left={-4.5} shadow-camera-right={4.5} shadow-camera-top={4.5} shadow-camera-bottom={-4.5} shadow-camera-near={0.5} shadow-camera-far={20} />
      <directionalLight ref={rim} />
      <Environment resolution={128} frames={1}>
        <color attach="background" args={["#6b6258"]} />
        <Lightformer form="rect" intensity={3.2} color="#fff4e4" position={[-3, 5, 3]} scale={[6, 4, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.8} color="#ffe2d2" position={[5, 1.5, -2]} scale={[2, 6, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.2} color="#e3f2ea" position={[-5, 0, -3]} scale={[2, 6, 1]} target={[0, 0, 0]} />
        <Lightformer form="circle" intensity={0.7} color="#d8a878" position={[0, -5, 0]} scale={[7, 7, 1]} target={[0, 0, 0]} />
      </Environment>
    </>
  );
}

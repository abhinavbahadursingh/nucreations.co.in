"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { DepthOfField, EffectComposer, Bloom, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode, type DepthOfFieldEffect } from "postprocessing";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { S, type Quality } from "@/lib/store";
import { flavours } from "@/config/site";
import { buildSteps } from "./assets";
import { Backdrop } from "./Backdrop";
import { Bowl } from "./Bowl";
import { label } from "./label";
import { Burst, Floaters, Hero } from "./Pop";
import { Pond } from "./Pond";
import { Pouch } from "./Pouch";
import { CameraRig, focus, Lights } from "./Rig";
import { Bed, Motes } from "./Under";
import { About, Why } from "./Why";

function Effects() {
  const dof = useRef<DepthOfFieldEffect>(null);
  useFrame(() => { if (dof.current) dof.current.target = focus.p; });
  return (
    <EffectComposer multisampling={4}>
      <DepthOfField ref={dof} target={focus.p} worldFocusRange={9} bokehScale={2.4} resolutionScale={0.5} />
      <Bloom mipmapBlur intensity={0.55} luminanceThreshold={1.05} luminanceSmoothing={0.3} />
      <ToneMapping mode={ToneMappingMode.NEUTRAL} />
    </EffectComposer>
  );
}

/** Compiles every shader and uploads every texture behind the loader, so nothing stutters mid-scroll. */
function Warm({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree();
  const n = useRef(0);
  useEffect(() => { flavours.forEach((_, i) => { gl.initTexture(label("front", i)); gl.initTexture(label("back", i)); }); }, [gl]);
  useFrame(() => {
    n.current++;
    if (n.current === 2) S.warm = true;
    if (n.current === 4) S.warm = false;
    if (n.current === 7) onReady();
  }, -20);
  void scene; void camera;
  return null;
}

/** Steps resolution down if frames are slow, and drops the lens effects as a last resort. */
function Governor({ q, onDropPost }: { q: Quality; onDropPost: () => void }) {
  const setDpr = useThree((s) => s.setDpr);
  const st = useRef({ t: 0, f: 0, dpr: 0, bad: 0 });
  useFrame((_, dt) => {
    const s = st.current;
    if (!S.ready || dt > 0.25) return;
    if (!s.dpr) s.dpr = Math.min(q.dpr, devicePixelRatio);
    s.t += dt; s.f++;
    if (s.t < 1.2) return;
    const fps = s.f / s.t; s.t = s.f = 0;
    s.bad = fps < (q.tier === "high" ? 50 : 36) ? s.bad + 1 : 0;
    if (s.bad < 2) return;
    s.bad = 0;
    if (s.dpr > 1) setDpr((s.dpr = Math.max(1, s.dpr - 0.25)));
    else if (q.post) onDropPost();
    else if (s.dpr > 0.75) setDpr((s.dpr = 0.75));
  });
  return null;
}

export default function Scene({ q, onProgress, onReady, onFail }: { q: Quality; onProgress: (p: number) => void; onReady: () => void; onFail: () => void }) {
  const [built, setBuilt] = useState(false);
  const [post, setPost] = useState(q.post);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const steps = buildSteps(q);
        for (let i = 0; i < steps.length; i++) {
          steps[i]();
          onProgress((i + 1) / (steps.length + 2));
          await new Promise((r) => setTimeout(r, 0));
          if (!live) return;
        }
        await document.fonts.ready;
        onProgress((steps.length + 1) / (steps.length + 2));
        setBuilt(true);
      } catch (e) { console.error(e); onFail(); }
    })();
    const vis = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", vis);
    return () => { live = false; document.removeEventListener("visibilitychange", vis); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!built) return null;
  return (
    <Canvas
      shadows={{ type: THREE.PCFSoftShadowMap }}
      dpr={Math.min(q.dpr, devicePixelRatio)}
      frameloop={hidden ? "never" : "always"}
      camera={{ fov: 32, near: 0.1, far: 140, position: [0, 1.8, 10] }}
      gl={{ antialias: !q.post, powerPreference: "high-performance", alpha: false, toneMapping: THREE.NeutralToneMapping }}
      onCreated={({ gl }) => gl.domElement.addEventListener("webglcontextlost", () => onFail())}
      style={{ pointerEvents: "none" }}
    >
      <CameraRig />
      <Lights q={q} />
      <Backdrop />
      <Pond q={q} /><Floaters q={q} /><Bed q={q} /><Motes q={q} />
      <Hero /><Burst q={q} /><Pouch /><Why /><About /><Bowl q={q} />
      {post && <Effects />}
      <Warm onReady={onReady} />
      <Governor q={q} onDropPost={() => setPost(false)} />
    </Canvas>
  );
}

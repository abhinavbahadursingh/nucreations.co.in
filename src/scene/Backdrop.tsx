"use client";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { S } from "@/lib/store";
import { ss } from "@/lib/math";
import { mixTex } from "./assets";
import { OUT, SKY } from "./glsl";
import { focus } from "./Rig";
import { colBot, colGlow, colTop, mixes } from "./world";

/** One full-view gradient that carries the background from dawn to underwater to roast to cream. */
export function Backdrop() {
  const ref = useRef<THREE.Mesh>(null!);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      uMix: { value: mixTex }, uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uGlowC: { value: new THREE.Color() },
      uM: { value: new THREE.Vector3() }, uF: { value: new THREE.Vector2() }, uT: { value: 0 }, uA: { value: 1 }, uGain: { value: 1 },
    },
    vertexShader: `varying vec3 vD; varying vec4 vC;
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vD = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; vC = gl_Position; }`,
    fragmentShader: `${SKY}
      varying vec3 vD; varying vec4 vC;
      uniform vec3 uTop, uBot, uGlowC, uM; uniform vec2 uF; uniform float uT, uA, uGain;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec2 n = vC.xy / vC.w;
        vec3 c = mix(uBot, uTop, smoothstep(-1.1, 1.1, n.y));
        if (uM.y > .001) {
          vec2 q = n - vec2(.25, 2.1); q.x *= uA;
          float a = atan(q.x, -q.y);
          float r = texture(uMix, vec3(a * .9, uT * .012, .3)).r * .6 + texture(uMix, vec3(a * 2.6 + .2, uT * .02, .6)).b * .4;
          float f = smoothstep(.47, .72, r) * smoothstep(3.4, .7, length(q));
          c += uM.y * f * vec3(.20, .42, .32) + uM.y * vec3(.06, .16, .12) * smoothstep(-.2, 1.4, n.y);
        }
        vec2 g = (n - uF) * vec2(uA, 1.);
        c = mix(c, uGlowC, clamp(uM.z * exp(-dot(g, g) * 1.05), 0., 1.));
        if (uM.x > .001) c = mix(c, dawn(normalize(vD)), uM.x);
        c *= uGain;
        c += (hash(gl_FragCoord.xy) - .5) / 200.;
        gl_FragColor = vec4(c, 1.);
        ${OUT}
      }`,
  }), []);
  useFrame(({ camera, size }, dt) => {
    const u = mat.uniforms, t = S.t;
    ref.current.position.copy(camera.position);
    u.uTop.value.setRGB(...(colTop(t) as [number, number, number]));
    u.uBot.value.setRGB(...(colBot(t) as [number, number, number]));
    u.uGlowC.value.setRGB(...(colGlow(t) as [number, number, number]));
    u.uGain.value = 1 + 0.17 * ss(t, 2.7, 3.1);
    u.uM.value.fromArray(mixes(t));
    u.uF.value.set(focus.dx * 2, focus.dy * 2);
    u.uA.value = size.width / size.height;
    u.uT.value += Math.min(dt, 0.05);
  }, -8);
  return <mesh ref={ref} material={mat} renderOrder={-100} frustumCulled={false}><sphereGeometry args={[60, 32, 20]} /></mesh>;
}

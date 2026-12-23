"use client";
import { useMemo } from "react";
import * as THREE from "three";
import { OUT } from "./glsl";

/** Soft contact shadow: a dark core where things touch, a wide falloff around it. Costs one quad. */
export function Blob({ position, size, opacity = 0.45 }: { position: [number, number, number]; size: [number, number]; opacity?: number }) {
  const m = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uO: { value: opacity } },
    vertexShader: "varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 vU; uniform float uO; void main() { float r = length(vU - .5) * 2.; float a = (exp(-r * r * 9.) * .75 + exp(-r * r * 3.) * .35) * smoothstep(1., .7, r); gl_FragColor = vec4(vec3(.2, .08, .03), a * uO); ${OUT} }`,
  }), [opacity]);
  return <mesh position={position} rotation-x={-Math.PI / 2} material={m} renderOrder={1}><planeGeometry args={size} /></mesh>;
}

/** Dawn sky, shared by the backdrop (seen directly) and used as the water's horizon colour. */
export const SKY = /* glsl */ `
uniform mediump sampler3D uMix;
vec3 dawn(vec3 d) {
  float y = d.y;
  vec3 c = mix(vec3(.93, .60, .47), vec3(.93, .76, .66), smoothstep(-.02, .12, y));
  c = mix(c, vec3(.64, .78, .69), smoothstep(.08, .34, y));
  c = mix(c, vec3(.33, .58, .5), smoothstep(.3, .9, y));
  vec3 sd = normalize(vec3(.34, .1, -1.));
  float s = max(dot(d, sd), 0.);
  c += vec3(1., .55, .34) * (pow(s, 14.) * .22 + pow(s, 160.) * .3);
  c += vec3(1., .86, .7) * smoothstep(.99935, .9996, s) * .8;
  float az = atan(d.x, -d.z);
  float far = .028 + .035 * texture(uMix, vec3(az * .55, .2, .5)).r + .018 * texture(uMix, vec3(az * 2.6, .7, .1)).b;
  float near = .004 + .06 * smoothstep(.42, .75, texture(uMix, vec3(az * .8 + .37, .4, .9)).r) + .02 * texture(uMix, vec3(az * 5., .1, .6)).b;
  c = mix(c, mix(vec3(.75, .62, .53), c, .35), smoothstep(far + .006, far - .004, y));
  c = mix(c, vec3(.42, .5, .42), .75 * smoothstep(near + .004, near - .003, y));
  c = mix(c, vec3(.95, .78, .67), .85 * smoothstep(.045, -.005, abs(y)));
  return c;
}`;
export const OUT = `\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n`; // includes must start their own line

import type { PhotoName } from '../../data/photos';

/** Name of a picture that can move. "heroMobile" is the phone crop of the home photograph. */
export type SceneName = PhotoName | 'heroMobile';
type Curve = [number, number, number, number, number, number, number, number];
/** Lights that travel along a road: a curve in picture coordinates (0–1, from the top left), how many, and size. */
export interface Traffic { path: Curve; n: number; size: number; speed: number; tint: 'mix' | 'white' | 'red' }
export interface Scene { glsl: string; traffic?: Traffic[] }

/*
 * Each scene is the body of `vec3 scene(vec2 p)`: p is the point of the photograph (0–1, y down) and the result
 * is its colour at time T. pic(p) reads the photograph. Positions below were measured on the actual files.
 */
const city = (water: number) => `
  vec2 q = p;
  float w = smoothstep(${water.toFixed(3)}, ${(water + 0.02).toFixed(3)}, p.y);
  float depth = 1.0 + (p.y - ${water.toFixed(3)}) * 9.0;
  q.x += w * (sin(p.y * 210.0 / depth - T * 2.1) * .0045 + sin(p.y * 90.0 + p.x * 14.0 + T * 1.3) * .003);
  q.y += w * sin(p.x * 46.0 + p.y * 120.0 - T * 1.7) * .0035;
  vec3 c = pic(q);
  float cell = hash(floor(p * vec2(190.0, 120.0)));
  float lit = smoothstep(.35, .8, dot(c, LUM)) * smoothstep(${(water - 0.08).toFixed(3)}, ${(water - 0.14).toFixed(3)}, p.y);
  c *= 1.0 + lit * .75 * sin(T * (.5 + cell * 1.6) + cell * 40.0);
  return c * (1.0 + w * .3 * sin(p.x * 30.0 - T * 1.4 + p.y * 60.0));`;

const sky = (bottom: number, tower: number) => `
  float m = (1.0 - smoothstep(${(bottom - 0.12).toFixed(3)}, ${bottom.toFixed(3)}, p.y)) * smoothstep(.018, .06, abs(p.x - ${tower.toFixed(3)}));
  float a = fract(T * .045), b = fract(T * .045 + .5);
  vec3 still = pic(p);
  vec3 moving = mix(pic(p + vec2((a - .5) * .12, 0.0)), pic(p + vec2((b - .5) * .12, 0.0)), abs(a * 2.0 - 1.0));
  return mix(still, moving, m);`;

export const SCENES: Record<SceneName, Scene> = {
  // The car drives: wheels turn, the paving runs underneath and light slides along the body.
  sell: { glsl: `
  vec3 c = pic(p);
  vec2 l = (p - vec2(.263, .643)) * vec2(R, 1.0), r = (p - vec2(.764, .652)) * vec2(R, 1.0);
  float dl = length(l), dr = length(r), rim = .0885;
  if (dl < rim * 1.06) c = mix(spin(vec2(.263, .643), l), c, smoothstep(rim * .97, rim * 1.06, dl));
  if (dr < rim * 1.06) c = mix(spin(vec2(.764, .652), r), c, smoothstep(rim * .97, rim * 1.06, dr));
  float floorM = smoothstep(.752, .768, p.y);
  if (floorM > 0.0) {
    float a = fract(T * .9), b = fract(T * .9 + .5);
    vec3 run = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      float s = float(i) * .006;
      run += mix(pic(p + vec2((a - .5) * .11 + s, 0.0)), pic(p + vec2((b - .5) * .11 + s, 0.0)), abs(a * 2.0 - 1.0)) * .25;
    }
    c = mix(c, run * 1.15, floorM);
  }
  float x = p.x + p.y * .25 + T * .34;
  float band = pow(.5 + .5 * sin(x * 9.0), 10.0) + .6 * pow(.5 + .5 * sin(x * 5.3 + 1.7), 16.0);
  float body = smoothstep(.06, .5, dot(c, LUM)) * (1.0 - floorM);
  c += c * body * band * 1.6;
  float air = pow(noise(vec2(p.x * 2.2 + T * 2.6, p.y * 74.0)), 7.0) * smoothstep(.74, .1, p.y) * (1.0 - body);
  return c + vec3(.78, .66, .46) * air * .32;` },

  // The road rushes past under the car. One step of P is exactly one lane marking, so the loop has no seam.
  wanted: { glsl: `
  vec2 P = vec2(.3196, -.179);
  float ph = fract(T * .62);
  vec2 q1 = p - P * ph, q2 = p + P * (1.0 - ph);
  float w1 = (1.0 - ph) * inside(q1) + .001, w2 = ph * inside(q2) + .001;
  vec3 road = (asphalt(q1, P) * w1 + asphalt(q2, P) * w2) / (w1 + w2);
  vec2 sway = vec2(sin(T * .9) * .0016, sin(T * 1.7) * .0012);
  float car = carMask(p);
  vec3 c = mix(road, pic(p + sway), car);
  vec2 d = (p - vec2(.405, .5)) * vec2(R, 1.0);
  vec2 dir = normalize(vec2(-.3196 * R, .179));
  float along = dot(d, dir), side = abs(dot(d, vec2(-dir.y, dir.x)));
  float beam = smoothstep(0.0, .05, along) * exp(-along * 3.4) * smoothstep(.05 + along * .42, 0.0, side);
  return c + vec3(1.0, .93, .78) * beam * .3;` },

  // Tail lamp: the three bars fill one after the other, slowly, like a sequential indicator.
  tail: { glsl: `
  vec3 c = pic(p + vec2(sin(T * .2) * .004, 0.0));
  float red = smoothstep(.1, .38, c.r - c.b);
  float s = p.x - (p.y - .5) * .27;
  float order = s < .455 ? 0.0 : (s < .605 ? 1.0 : 2.0);
  float t = mod(T, 3.6);
  float on = smoothstep(order * .42, order * .42 + .5, t) * (1.0 - smoothstep(2.6, 3.4, t));
  float glow = smoothstep(0.0, 1.4, t) * (1.0 - smoothstep(2.6, 3.4, t));
  float lamp = smoothstep(.26, .32, s) * smoothstep(.44, .5, p.y);
  c *= mix(1.0, mix(.6 + .5 * glow, .5 + .85 * on, lamp), red);
  float back = smoothstep(.62, .72, p.x) * smoothstep(.62, .5, p.y);
  float pass = pow(.5 + .5 * sin(p.x * 7.0 - T * 1.1), 6.0);
  return c * (1.0 + back * (pass * .5 - .15));` },

  // Street behind the car streams by, light runs around the tyre and over the paintwork.
  wheel: { glsl: `
  float edge = .165 + max(0.0, p.y - .2) * .2;
  float street = 1.0 - smoothstep(edge - .02, edge + .004, p.x);
  float a = fract(T * .8), b = fract(T * .8 + .5);
  vec3 c = pic(p);
  vec3 run = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float s = float(i) * .011;
    run += mix(pic(p - vec2((a - .5) * .15 + s, 0.0)), pic(p - vec2((b - .5) * .15 + s, 0.0)), abs(a * 2.0 - 1.0)) * .2;
  }
  c = mix(c, run * 1.2, street);
  vec2 d = (p - vec2(.405, .55)) / vec2(.135, .33);
  float ring = smoothstep(.22, .06, abs(length(d) - .97));
  float ang = atan(d.y, d.x);
  c += c * ring * 1.5 * pow(.5 + .5 * sin(ang * 3.0 - T * 5.0), 3.0);
  float hub = smoothstep(.86, .8, length(d));
  c += vec3(.75, .72, .66) * hub * pow(.5 + .5 * sin(ang * 5.0 + T * 4.2), 12.0) * .11 * smoothstep(.1, .5, length(d));
  float body = (1.0 - street) * smoothstep(1.04, 1.2, length(d));
  float x = p.x - p.y * .5 - T * .3;
  float streak = pow(.5 + .5 * sin(x * 7.0), 22.0) + .7 * pow(.5 + .5 * sin(x * 4.1 + 2.0), 30.0);
  return c + vec3(.95, .76, .48) * streak * body * .34 * smoothstep(1.0, .1, p.y) * (.35 + noise(vec2(p.x * 5.0, p.y * 46.0)));` },

  // Slow drive through the car park.
  match: { glsl: `
  vec2 v = vec2(.475, .5);
  float a = fract(T * .13), b = fract(T * .13 + .5);
  vec2 qa = v + (p - v) / (1.0 + a * .55), qb = v + (p - v) / (1.0 + b * .55);
  vec3 c = mix(pic(qa), pic(qb), smoothstep(0.0, 1.0, abs(a * 2.0 - 1.0)));
  float d = length((p - v) * vec2(1.0, .7));
  float bright = smoothstep(.05, .3, dot(c, LUM));
  float lamp = pow(.5 + .5 * sin(log(d + .02) * 7.0 - T * 2.4), 5.0) * smoothstep(.55, .3, p.y);
  float sweep = pow(.5 + .5 * sin(log(d + .02) * 5.0 - T * 1.7), 4.0) * smoothstep(.5, .75, p.y);
  return c * (1.45 + (lamp * 1.6 + sweep) * bright);` },

  hero: { glsl: sky(.4, .497), traffic: [
    { path: [.30, .80, .42, .90, .66, .92, 1.0, .80], n: 26, size: 0.0057, speed: .06, tint: 'mix' },
    { path: [.34, .86, .60, .93, .80, .94, 1.0, .98], n: 24, size: 0.0068, speed: .07, tint: 'mix' },
    { path: [.64, .99, .76, .88, .85, .85, 1.0, .79], n: 16, size: 0.0065, speed: .08, tint: 'white' },
    { path: [.325, .87, .35, .92, .37, .96, .40, 1.0], n: 8, size: 0.0074, speed: .11, tint: 'red' },
    { path: [1.0, .83, .97, .88, .95, .94, .93, 1.0], n: 12, size: 0.0081, speed: .12, tint: 'mix' },
  ] },
  heroMobile: { glsl: sky(.34, .49), traffic: [
    { path: [.21, .687, .45, .715, .77, .83, 1.0, .91], n: 24, size: 0.0115, speed: .07, tint: 'mix' },
    { path: [.43, .995, .62, .86, .79, .73, 1.0, .69], n: 14, size: 0.0115, speed: .08, tint: 'white' },
    { path: [.21, .70, .31, .79, .38, .90, .41, 1.0], n: 14, size: 0.0121, speed: .10, tint: 'red' },
    { path: [.60, .885, .70, .95, .85, .98, 1.0, .99], n: 10, size: 0.0121, speed: .10, tint: 'mix' },
  ] },
  how: { glsl: `return pic(p) * (1.0 + .1 * sin(T * .35) * smoothstep(.55, .3, p.y) * smoothstep(.6, 0.0, p.x));`, traffic: [
    { path: [.375, .675, .54, .74, .67, .80, .78, .85], n: 24, size: 0.0062, speed: .08, tint: 'mix' },
    { path: [.41, .995, .50, .83, .57, .69, .70, .65], n: 16, size: 0.0062, speed: .09, tint: 'white' },
    { path: [.78, .80, .76, .66, .79, .55, .83, .51], n: 20, size: 0.0054, speed: .09, tint: 'mix' },
    { path: [.385, .72, .46, .88, .49, .91, .61, 1.0], n: 14, size: 0.0073, speed: .10, tint: 'red' },
  ] },

  // Night in the dunes: stars, blowing sand and a far-off car crossing the slope.
  find: { glsl: `
  float w = smoothstep(.5, .75, p.y);
  vec3 c = pic(p + vec2(sin(p.y * 80.0 + T * .8) * .0016, sin(p.x * 60.0 - T) * .0012) * w);
  vec2 g = p * vec2(R, 1.0) * 46.0;
  float h = hash(floor(g)), star = smoothstep(.09, 0.0, length(fract(g) - .3 - .4 * vec2(hash(floor(g) + 3.0), hash(floor(g) + 7.0))));
  c += vec3(.85, .9, 1.0) * star * step(.72, h) * smoothstep(.2, .04, p.y) * (.35 + .65 * pow(.5 + .5 * sin(T * (1.0 + h * 2.0) + h * 50.0), 2.0));
  float dust = noise(vec2(p.x * 5.0 - T * .55, p.y * 22.0 + sin(p.x * 6.0) * .8)) * noise(vec2(p.x * 11.0 - T * .9, p.y * 40.0));
  return c * 1.15 + vec3(.5, .56, .85) * pow(dust, 1.6) * .42 * smoothstep(.25, .6, p.y);`, traffic: [
    { path: [0.0, .47, .20, .56, .36, .60, .52, .86], n: 3, size: 0.0115, speed: .035, tint: 'white' },
  ] },

  contact: { glsl: city(.735), traffic: [
    { path: [0.0, .702, .3, .705, .7, .703, 1.0, .70], n: 18, size: 0.0051, speed: .05, tint: 'mix' },
  ] },
  about: { glsl: city(.885), traffic: [
    { path: [0.0, .868, .3, .869, .7, .867, 1.0, .865], n: 20, size: 0.0051, speed: .05, tint: 'mix' },
  ] },
  marina: { glsl: city(.735), traffic: [
    { path: [0.0, .716, .3, .718, .7, .716, 1.0, .716], n: 18, size: 0.0054, speed: .05, tint: 'mix' },
  ] },
  auth: { glsl: `
  float m = noise(vec2(p.x * 2.4 - T * .1, p.y * 9.0)) * noise(vec2(p.x * 4.0 - T * .16, p.y * 15.0 + 4.0));
  vec3 c = pic(p);
  float air = smoothstep(.28, .5, dot(c, LUM));
  return c + vec3(1.0, .72, .5) * m * .42 * mix(.35, 1.0, air) * smoothstep(.1, .7, p.y);`, traffic: [
    { path: [0.0, .972, .3, .970, .7, .972, 1.0, .970], n: 16, size: 0.0101, speed: .06, tint: 'mix' },
    { path: [0.0, .20, .3, .15, .7, .12, 1.0, .06], n: 1, size: 0.0108, speed: .02, tint: 'white' },
  ] },
};

/** Helpers shared by the scenes. */
export const COMMON = `
precision highp float;
varying vec2 v;
uniform sampler2D tex;
uniform vec4 view;   // xy = scale, zw = offset: canvas point to photograph point (object-fit: cover)
uniform float T, R;  // seconds, width / height of the photograph
const vec3 LUM = vec3(.299, .587, .114);
vec3 pic(vec2 p) { return texture2D(tex, clamp(p, .002, .998)).rgb; }
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec3 spin(vec2 centre, vec2 d) {
  float a = -T * 4.4, s = sin(a), k = cos(a);
  return pic(centre + vec2(d.x * k - d.y * s, d.x * s + d.y * k) / vec2(R, 1.0));
}
float inside(vec2 p) { vec2 e = smoothstep(vec2(0.0), vec2(.05), p) * smoothstep(vec2(0.0), vec2(.05), 1.0 - p); return e.x * e.y; }
float carMask(vec2 p) {
  vec2 d = (p - vec2(.514, .453)) * vec2(R, 1.0);
  vec2 dir = normalize(vec2(.3196 * R, -.179));
  return smoothstep(1.12, .9, length(vec2(dot(d, dir) / .235, dot(d, vec2(-dir.y, dir.x)) / .13)));
}
// The road without the car: its place is filled from further along the same lane.
vec3 asphalt(vec2 p, vec2 P) { return mix(pic(p), pic(p + P * (p.x < .514 ? -.93 : .93)), smoothstep(0.0, .35, carMask(p))); }
`;

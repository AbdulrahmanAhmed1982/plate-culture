import type { PhotoName } from '../../data/photos';

/** Name of a picture that can move. "heroMobile" is the phone crop of the home photograph. */
export type SceneName = PhotoName | 'heroMobile';
type Curve = [number, number, number, number, number, number, number, number];
/** Lights that travel along a road: a curve in picture coordinates (0–1, from the top left), how many, and size. */
export interface Traffic { path: Curve; n: number; size: number; speed: number; tint: 'mix' | 'white' | 'red' }
/** Number plate on the car: its corners from the top left, clockwise, and the colour of the light that falls on it. */
export interface PlateSpot { corners: Curve; tone: [number, number, number] }
export interface Scene { glsl: string; traffic?: Traffic[]; plate?: PlateSpot }

/** Numbers that take turns on the cars. "PC" stands for the brand and is no real plate code. The first one is also part of the photographs. */
export const CAR_PLATES = ['777', '7', '2026', '1001'];

/*
 * Each scene is the body of `vec3 scene(vec2 p)`: p is the point of the photograph (0–1, y down) and the result
 * is its colour at time T. pic(p) reads the photograph. Positions below were measured on the actual files.
 */

/** White sports car before Dubai Marina. The phone crop starts at x0 and is `w` of the full picture wide. */
const marina = (x0: number, w: number) => `
  vec2 f = vec2(${x0.toFixed(3)} + p.x * ${w.toFixed(3)}, p.y);
  float car = smoothstep(1.12, .88, length((f - vec2(.483, .77)) / vec2(.25, .21)));
  float far = (1.0 - smoothstep(.58, .68, p.y)) * (1.0 - car);
  vec3 c = pic(p);
  float lum = dot(c, LUM);
  c *= 1.0 + far * (noise(vec2(p.x * 3.0 - T * .07, p.y * 8.0)) - .5) * .22;
  c += c * far * band(f.x * 8.0 + f.y * 3.0 - T * .8, 9.0) * .6;
  float water = smoothstep(.68, .7, p.y) * smoothstep(.8, .78, p.y) * (1.0 - car);
  c *= 1.0 + water * .35 * sin(p.y * 300.0 - T * 3.0 + sin(f.x * 50.0 + T) * 2.0);
  c += c * car * smoothstep(.15, .5, lum) * band(f.x * 9.0 - f.y * 5.0 - T * .9, 16.0) * .75;
  vec2 a = (f - vec2(.322, .745)) * vec2(1.5, 1.0), b = (f - vec2(.65, .745)) * vec2(1.5, 1.0);
  float l = exp(-length(a) / .022) + exp(-length(b) / .022) + .3 * (exp(-length(a) / .09) + exp(-length(b) / .09));
  float ground = smoothstep(.93, .96, p.y) * (exp(-abs(a.x) * 9.0) + exp(-abs(b.x) * 9.0)) * .1;
  return c + vec3(1.0, .9, .72) * (l + ground) * lamps() * .8;`;

export const SCENES: Record<SceneName, Scene> = {
  hero: { glsl: marina(0, 1), plate: { corners: [.4440, .8445, .5210, .8445, .5210, .8750, .4440, .8750], tone: [.79, .66, .5] } },
  heroMobile: { glsl: marina(.2, .56), plate: { corners: [.4357, .8445, .5732, .8445, .5732, .8750, .4357, .8750], tone: [.79, .66, .5] } },

  // Studio: a light bar travels over the paintwork while mist drifts along the floor.
  porsche: { glsl: `
  vec3 c = pic(p);
  float lum = dot(c, LUM);
  float x = p.x * 7.0 + p.y * 5.0 - T * .8;
  c *= .72 + 1.15 * band(x, 5.0) + .35 * band(x * .53 + 2.0, 8.0);
  float l = glow(p, vec2(.303, .47), .035) + glow(p, vec2(.737, .562), .045) + .25 * (glow(p, vec2(.303, .47), .12) + glow(p, vec2(.737, .562), .14));
  c += vec3(.86, .93, 1.0) * l * lamps() * .8;
  return c + vec3(.45, .5, .6) * mist(p, .22) * smoothstep(.72, .95, p.y) * .5 * (1.0 - smoothstep(.1, .5, lum));`,
    plate: { corners: [.3204, .7086, .5018, .7637, .5024, .8223, .3242, .7616], tone: [.8, .8, .82] } },

  // The saloon drives: its wheel turns, street and road stream past, light slides along the wing.
  bentley: { glsl: `
  float hood = .35 - .1 * smoothstep(.42, .8, p.x) - .13 * smoothstep(.8, 1.0, p.x);
  float left = 1.0 - smoothstep(.35, .368, p.x);
  float m = max(max(left, 1.0 - smoothstep(hood - .04, hood - .015, p.y)), smoothstep(.81, .84, p.y));
  vec3 c = pic(p);
  if (m > 0.0) {
    float a = fract(T * .7), b = fract(T * .7 + .5);
    float edge = p.y > .81 || p.x > .368 ? 1.0 : .345;
    vec3 run = vec3(0.0);
    for (int i = 0; i < 5; i++) {
      float s = float(i) * .01;
      run += mix(pic(vec2(min(edge, p.x - (a - .5) * .16 - s), p.y)), pic(vec2(min(edge, p.x - (b - .5) * .16 - s), p.y)), abs(a * 2.0 - 1.0)) * .2;
    }
    c = mix(c, run * 1.25, m);
  }
  vec2 hub = vec2(.805, .643), rad = vec2(.103, .158), d = (p - hub) / rad;
  float r = length(d);
  if (r < 1.0) {
    vec3 w = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      float g = T * 3.4 + float(i) * .05, s = sin(g), k = cos(g);
      w += pic(hub + vec2(d.x * k - d.y * s, d.x * s + d.y * k) * rad) * .25;
    }
    c = mix(w, c, smoothstep(.9, 1.0, r));
  }
  float body = (1.0 - m) * smoothstep(.05, .35, dot(c, LUM));
  c += c * body * (band(p.x * 8.0 + p.y * 4.0 - T * 1.7, 9.0) * 1.5 + .7 * band(p.x * 4.7 + p.y * 2.0 - T * 1.2, 14.0));
  float l = glow(p, vec2(.537, .455), .03) + .7 * glow(p, vec2(.612, .44), .024) + .25 * glow(p, vec2(.537, .455), .12);
  float beam = left * smoothstep(.0, .3, p.x) * exp(-abs(p.y - .5 - (.45 - p.x) * .25) * 7.0) * .16;
  return c * 1.15 + vec3(.95, .96, 1.0) * (l * .7 + beam) * (.6 + .4 * lamps());` },

  // Showroom behind glass: ceiling lights run, reflections of passing cars slide over the window.
  showroom: { glsl: `
  vec3 c = pic(p);
  float lum = dot(c, LUM);
  float roof = smoothstep(.24, .2, p.y) * smoothstep(.5, .8, lum);
  c *= 1.0 - roof * .55 * band(p.x * 5.0 - T * 1.1, 3.0);
  float cars = smoothstep(.5, .6, p.y) * smoothstep(.08, .4, lum);
  c *= 1.0 + cars * (1.0 * band(p.x * 6.0 - p.y * 3.0 - T * 1.0, 8.0) - .18);
  float g = p.x + p.y * .35;
  c += vec3(1.0, .82, .56) * (band(g * 4.0 - T * .7, 60.0) + .6 * band(g * 4.0 - T * .7 - .35, 90.0)) * .1 * smoothstep(.05, .3, p.y);
  float l = glow(p, vec2(.225, .795), .02) + glow(p, vec2(.725, .757), .022) + glow(p, vec2(.68, .762), .014);
  return c + vec3(1.0, .95, .84) * l * lamps() * .7;`,
    plate: { corners: [.3327, .836, .4378, .836, .4382, .875, .3333, .875], tone: [.72, .73, .75] } },

  // Inside the cabin on a night drive: street lights pass over leather and chrome.
  cabin: { glsl: `
  vec3 c = pic(p + vec2(sin(T * .35) * .008, sin(T * .5) * .003) * (1.1 - p.y));
  float lum = dot(c, LUM);
  float x = p.x * 5.0 + p.y * 3.0 - T * 1.15;
  c *= .82 + .95 * band(x, 9.0) + .45 * band(x * .61 + 1.0, 12.0);
  float spark = smoothstep(.55, .9, lum) * smoothstep(.12, .3, c.r - c.b);
  return c + c * spark * .5 * sin(T * 2.0 + hash(floor(p * 14.0)) * 40.0);`, traffic: [
    { path: [1.0, .06, .7, .10, .35, .16, 0.0, .30], n: 5, size: 0.016, speed: .09, tint: 'white' },
  ] },

  // Convertible at night: traffic lights sweep along the car and the wet street.
  dawn: { glsl: `
  float low = smoothstep(.78, .9, p.y);
  vec3 c = pic(p + vec2(sin(p.y * 160.0 - T * 2.0) * .0022, 0.0) * low);
  float car = smoothstep(.46, .53, p.y) * smoothstep(.82, .76, p.y) * smoothstep(.05, .1, p.x);
  float x = p.x * 6.0 + p.y * 2.0 - T * 1.5;
  c += (c * 1.5 + vec3(.05, .075, .08)) * car * band(x, 12.0);
  c += c * low * (band(x, 7.0) * .9 + .2 * sin(p.x * 30.0 + T));
  float neon = smoothstep(.15, .4, c.r - c.b) * smoothstep(.55, .5, p.y);
  c *= 1.0 + neon * .3 * sin(T * 1.6);
  float l = glow(p, vec2(.105, .598), .02) + .2 * glow(p, vec2(.105, .598), .1);
  return c + vec3(1.0, .72, .35) * l * lamps() * .7 + vec3(1.0, .12, .06) * glow(p, vec2(.962, .555), .03) * (.35 + .25 * sin(T * .9));` },

  // The ring lamp of the off-roader lights up around its circle.
  gclass: { glsl: `
  vec3 c = pic(p);
  float lum = dot(c, LUM);
  vec2 d = (p - vec2(.44, .612)) * vec2(R, 1.0);
  float ang = atan(d.y, d.x), near = smoothstep(.24, .19, length(d));
  float ring = near * smoothstep(.45, .8, lum);
  float run = pow(.5 + .5 * cos(ang - T * 1.5), 2.0);
  c *= 1.0 + ring * (run * .7 - .5);
  float halo = exp(-abs(length(d * vec2(.93, 1.08)) - .15) / .05);
  c += vec3(.85, .93, 1.0) * halo * run * .17;
  float x = p.x * 5.0 - p.y * 4.0 - T * .75;
  return c * (1.0 + (1.0 - ring) * (1.5 * band(x, 8.0) + .7 * band(x * .57 + 2.0, 12.0)));` },

  // Rain in front of the hall, daylight lamps glowing through it.
  rain: { glsl: `
  float w = smoothstep(.64, .74, p.y);
  vec3 c = pic(p + vec2(sin(p.y * 190.0 - T * 3.0) * .0022, sin(p.x * 70.0 + p.y * 90.0 + T * 2.4) * .0022) * w);
  float fall = 0.0;
  for (int i = 0; i < 2; i++) {
    float k = float(i), g = (p.x * R + p.y * .06) * (70.0 + k * 45.0), id = floor(g), h = hash(vec2(id, 3.0 + k));
    float y = fract(p.y * (1.3 + k * .6) - T * (1.7 + h) - h * 17.0);
    fall += smoothstep(.5, .15, abs(fract(g) - .5)) * smoothstep(.82, 1.0, y) * step(.45, h) * (.8 - k * .3);
  }
  c += vec3(.55, .68, .76) * fall * .3;
  float l = glow(p, vec2(.365, .552), .04) + glow(p, vec2(.635, .552), .04) + .3 * (glow(p, vec2(.365, .552), .16) + glow(p, vec2(.635, .552), .16));
  float wet = w * (exp(-abs(p.x - .365) * 16.0) + exp(-abs(p.x - .635) * 16.0)) * (.5 + .5 * noise(vec2(p.x * 40.0, p.y * 60.0 - T * 2.0))) * .3;
  return c * 1.1 + vec3(1.0, .5, .2) * (l + wet) * lamps() * .75 + vec3(.3, .42, .48) * mist(p, .12) * .22 * smoothstep(.2, .6, p.y);` },

  // Only the outline of the car: a light runs along the roof.
  silhouette: { glsl: `
  vec3 c = pic(p);
  float x = p.x * 5.0 - T * .95;
  return c * (.55 + 2.3 * band(x, 7.0) + .8 * band(x * .55 + 1.3, 10.0)) + vec3(.6, .5, .34) * mist(p, .14) * .16 * smoothstep(.5, .9, p.y);` },

  // Limousine at night: lamps breathe, light climbs over the grille, mist lies on the ground.
  phantom: { glsl: `
  vec3 c = pic(p);
  float lum = dot(c, LUM);
  float car = smoothstep(.24, .3, p.y) * smoothstep(.78, .72, p.y);
  c += c * car * smoothstep(.04, .35, lum) * 1.3 * band(p.x * 7.0 + p.y * 3.0 - T * .95, 9.0);
  float l = glow(p, vec2(.22, .474), .035) + glow(p, vec2(.785, .474), .035) + .8 * (glow(p, vec2(.243, .56), .024) + glow(p, vec2(.777, .56), .024));
  c += vec3(1.0, .94, .82) * (l + .2 * (glow(p, vec2(.23, .5), .14) + glow(p, vec2(.78, .5), .14))) * lamps() * .75;
  return c + vec3(.62, .64, .7) * mist(p, .2) * .55 * smoothstep(.62, .85, p.y);`,
    plate: { corners: [.4049, .6227, .6049, .6227, .6049, .6640, .4049, .6640], tone: [.62, .62, .64] } },

  // Motorcycle in the dark: smoke rolls past, its outline lights up, the headlamp glows.
  bike: { glsl: `
  vec3 c = pic(p);
  float lum = dot(c, LUM);
  c += c * smoothstep(.1, .6, lum) * smoothstep(.62, .5, p.y) * 1.3 * band(p.x * 9.0 - T * 1.2, 7.0);
  c *= .9 + .45 * band(p.x * 4.0 - T * .5, 3.0) * smoothstep(.4, .5, p.y);
  float smoke = mist(p, .32) * smoothstep(.08, .5, p.y) * smoothstep(1.0, .72, p.y);
  vec2 d = (p - vec2(.352, .15)) * vec2(R, 1.0);
  float beam = smoothstep(0.0, -.03, d.x) * exp(d.x * 1.7) * smoothstep(.05 - d.x * .26, 0.0, abs(d.y + d.x * .1));
  float l = lamps();
  return c + vec3(.7, .74, .82) * smoke * (.42 + beam * 1.4 * l) + vec3(1.0, .93, .78) * (glow(p, vec2(.352, .15), .035) * .9 + beam * .16) * l;` },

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
// Soft light around a lamp, r = reach as a part of the picture's height.
float glow(vec2 p, vec2 c, float r) { return exp(-length((p - c) * vec2(R, 1.0)) / r); }
// A narrow bright band; the larger k, the narrower.
float band(float x, float k) { return pow(.5 + .5 * sin(x), k); }
// Headlamps breathe, then greet with a double flash every few seconds.
float lamps() { float t = mod(T, 7.0); return .45 + .25 * sin(T * .9) + .9 * (smoothstep(.12, 0.0, abs(t - 5.2)) + smoothstep(.12, 0.0, abs(t - 5.65))); }
float mist(vec2 p, float speed) { return noise(vec2(p.x * 3.0 - T * speed, p.y * 9.0)) * noise(vec2(p.x * 6.0 - T * speed * 1.7, p.y * 17.0 + 4.0)); }
float inside(vec2 p) { vec2 e = smoothstep(vec2(0.0), vec2(.05), p) * smoothstep(vec2(0.0), vec2(.05), 1.0 - p); return e.x * e.y; }
float carMask(vec2 p) {
  vec2 d = (p - vec2(.514, .453)) * vec2(R, 1.0);
  vec2 dir = normalize(vec2(.3196 * R, -.179));
  return smoothstep(1.12, .9, length(vec2(dot(d, dir) / .235, dot(d, vec2(-dir.y, dir.x)) / .13)));
}
// The road without the car: its place is filled from further along the same lane.
vec3 asphalt(vec2 p, vec2 P) { return mix(pic(p), pic(p + P * (p.x < .514 ? -.93 : .93)), smoothstep(0.0, .35, carMask(p))); }
`;

/** Number plate laid over the car: H turns a point of the photograph into a point of the plate, `plates` holds four plates in rows. */
export const PLATE = `
uniform sampler2D plates;
uniform mat3 H;
uniform vec4 tone; // w = 1 once the plates are drawn
vec4 row(vec2 u, float n) { return texture2D(plates, vec2(clamp(u.x, .004, .996), (mod(n, 4.0) + clamp(u.y, .02, .98)) * .25)); }
vec3 plated(vec3 c, vec2 p) {
  vec3 h = H * vec3(p, 1.0);
  vec2 u = h.xy / h.z;
  float n = floor(T / 4.2), at = mix(-.3, 1.3, smoothstep(.74, 1.0, fract(T / 4.2)));
  vec4 a = row(u, n), b = row(u, n + 1.0);
  float k = step(u.x, at);
  float on = step(0.0, u.x) * step(u.x, 1.0) * step(0.0, u.y) * step(u.y, 1.0) * tone.w;
  float shine = exp(-abs(u.x - at) * 16.0);
  vec4 q = mix(a, b, k);
  return mix(c, q.rgb * tone.rgb + vec3(1.0, .86, .58) * shine * .7, on * q.a);
}
`;

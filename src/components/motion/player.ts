import { drawPlate, ensureFonts } from '../../utils/plateCanvas';
import { CAR_PLATES, COMMON, PLATE, SCENES, type PlateSpot, type SceneName, type Traffic } from './scenes';

const VERT = 'attribute vec2 a; varying vec2 v; void main() { v = vec2(a.x * .5 + .5, .5 - a.y * .5); gl_Position = vec4(a, 0., 1.); }';
const DOT_VERT = `attribute vec4 a; attribute vec3 c; uniform vec4 view; uniform float px; varying vec3 k;
void main() { vec2 p = (a.xy - view.zw) / view.xy; k = c * a.w; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.); gl_PointSize = max(3., a.z * px / view.x); }`;
const DOT_FRAG = `precision mediump float; varying vec3 k;
void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(k * (pow(max(0., 1. - d), 2.) * .9 + smoothstep(.34, .1, d) * 1.2), 1.); }`;

function program(gl: WebGLRenderingContext, vs: string, fs: string) {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('motion: shader not supported');
  return p;
}

const TINT = { white: [1, 0.93, 0.76], red: [1, 0.2, 0.1] };
const rand = (i: number) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** Position, size and colour of every travelling light at time t. */
function lights(traffic: Traffic[], t: number, out: Float32Array) {
  let o = 0, id = 0;
  for (const { path: b, n, size, speed, tint } of traffic) {
    for (let i = 0; i < n; i++, id++) {
      const r = rand(id), back = tint === 'mix' && i % 2 === 1;
      const s = ((i + r * 0.8) / n + t * speed * (0.75 + r * 0.5)) % 1;
      const k = back ? 1 - s : s, j = 1 - k;
      const w = [j * j * j, 3 * j * j * k, 3 * j * k * k, k * k * k];
      const col = tint === 'red' || back ? TINT.red : TINT.white;
      out.set([
        w[0] * b[0] + w[1] * b[2] + w[2] * b[4] + w[3] * b[6],
        w[0] * b[1] + w[1] * b[3] + w[2] * b[5] + w[3] * b[7] + (back ? size * 0.9 : 0),
        size * (2.2 + r), Math.min(1, s * 12, (1 - s) * 12), ...col,
      ], o);
      o += 7;
    }
  }
  return o / 7;
}

/** Matrix (by columns) that turns a point of the photograph into a point of the plate, both 0–1. */
function plateMatrix([x0, y0, x1, y1, x2, y2, x3, y3]: PlateSpot['corners']) {
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
  const [a, b, c, d, e, f] = [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0];
  return [e - f * h, f * g - d, d * h - e * g, c * h - b, a - c * g, b * g - a * h, b * f - c * e, c * d - a * f, a * e - b * d]; // inverse, up to scale
}

/** The four plates below each other on one square canvas. */
async function plateSheet() {
  await ensureFonts();
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const ctx = cv.getContext('2d')!;
  CAR_PLATES.forEach((number, i) => {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, i * 128, 512, 128); ctx.clip();
    ctx.translate(0, i * 128); ctx.scale(1, 128 / (512 / 4.4));
    drawPlate(ctx, 0, 0, 512, { code: 'PC', number, emirate: 'dubai' });
    ctx.restore();
  });
  return cv;
}

export type MotionState = 'on' | 'slow' | 'off';

/**
 * Plays a photograph on a canvas laid exactly over its <img>. Draws about 30 times a second, only while visible.
 * A few early frames are timed including the graphics chip's own work. A device that cannot keep up first gets a
 * lower resolution, then the still photograph with a light drift ("slow").
 */
export function play(canvas: HTMLCanvasElement, img: HTMLImageElement, name: SceneName, onState: (s: MotionState) => void) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true }); // null where only slow software drawing exists
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  // Some browsers offer 3D drawn by the processor when there is no graphics chip: far too heavy for a background.
  const software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(info && gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)));
  if (!gl || (software && !(window as { __allowSoftwareGL?: boolean }).__allowSoftwareGL)) { onState('slow'); return null; }
  const scene = SCENES[name], traffic = scene.traffic ?? [];
  let main: WebGLProgram, dots: WebGLProgram | null;
  try {
    main = program(gl, VERT, `${COMMON}${scene.plate ? PLATE : ''}\nvec3 scene(vec2 p) {${scene.glsl}\n}\nvoid main() { vec2 p = view.zw + v * view.xy; vec3 c = scene(p); ${scene.plate ? 'c = plated(c, p); ' : ''}gl_FragColor = vec4(c, 1.); }`);
    dots = traffic.length ? program(gl, DOT_VERT, DOT_FRAG) : null;
  } catch { onState('slow'); return null; }

  const quad = gl.createBuffer(), points = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, val] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  let plated = 0;
  if (scene.plate) plateSheet().then((sheet) => {
    if (dead) return;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    plated = 1;
  }).catch(() => { /* the plate in the photograph stays */ });
  const matrix = scene.plate && plateMatrix(scene.plate.corners);
  const buf = new Float32Array(traffic.reduce((n, x) => n + x.n, 0) * 7);
  const ratio = img.naturalWidth / img.naturalHeight;

  let quality = 1, raf = 0, last = 0, clock = 0, frames = 0, running = false, dead = false;

  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const k = Math.min(devicePixelRatio || 1, 1.5, 1600 / Math.max(1, w)) * quality;
    const W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  };

  /** Same framing as object-fit: cover, plus a slow breathing zoom. */
  const view = (t: number) => {
    const c = canvas.width / canvas.height;
    const [px, py] = getComputedStyle(img).objectPosition.split(' ').map((x) => parseFloat(x) / 100);
    const sx = Math.min(1, c / ratio), sy = Math.min(1, ratio / c);
    const zoom = 1 / (1.03 + 0.03 * Math.sin(t * 0.16 - 1.57));
    const ox = (1 - sx) * px, oy = (1 - sy) * py;
    return [sx * zoom, sy * zoom, ox + sx * (1 - zoom) / 2, oy + sy * (1 - zoom) / 2];
  };

  const draw = (t: number) => {
    size();
    const vw = view(t);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(main);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    const a = gl.getAttribLocation(main, 'a');
    gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.uniform4fv(gl.getUniformLocation(main, 'view'), vw);
    gl.uniform1f(gl.getUniformLocation(main, 'T'), t);
    gl.uniform1f(gl.getUniformLocation(main, 'R'), ratio);
    if (scene.plate) {
      gl.uniform1i(gl.getUniformLocation(main, 'plates'), 1);
      gl.uniformMatrix3fv(gl.getUniformLocation(main, 'H'), false, matrix!);
      gl.uniform4f(gl.getUniformLocation(main, 'tone'), ...scene.plate.tone, plated);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!dots) return;
    const n = lights(traffic, t, buf);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(dots);
    gl.bindBuffer(gl.ARRAY_BUFFER, points); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.DYNAMIC_DRAW);
    const da = gl.getAttribLocation(dots, 'a'), dc = gl.getAttribLocation(dots, 'c');
    gl.enableVertexAttribArray(da); gl.vertexAttribPointer(da, 4, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(dc); gl.vertexAttribPointer(dc, 3, gl.FLOAT, false, 28, 16);
    gl.uniform4fv(gl.getUniformLocation(dots, 'view'), vw);
    gl.uniform1f(gl.getUniformLocation(dots, 'px'), canvas.width);
    gl.drawArrays(gl.POINTS, 0, n);
    gl.disableVertexAttribArray(dc); if (da !== a) gl.disableVertexAttribArray(da);
  };

  const tick = (now: number) => {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const gap = now - last;
    if (gap < 30) return;
    last = now;
    clock += Math.min(gap, 100) / 1000;
    frames++;
    if (frames !== 12 && frames !== 40 && frames !== 120) { draw(clock); return; }
    if (Math.min(cost(), cost()) < 14) return;
    if (quality === 1) quality = 0.6; else if (quality === 0.6) quality = 0.4; else giveUp();
  };
  const giveUp = () => { stop(); canvas.hidden = true; onState('slow'); };
  const pixel = new Uint8Array(4);
  /** Milliseconds one frame really takes: reading a pixel back waits for the drawing to finish. */
  const cost = () => { gl.finish(); const s = performance.now(); draw(clock); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); return performance.now() - s; };
  const start = () => { if (running || dead) return; running = true; last = performance.now(); raf = requestAnimationFrame(tick); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  const lost = () => { stop(); dead = true; canvas.hidden = true; onState('slow'); };
  canvas.addEventListener('webglcontextlost', lost);
  draw(0);
  onState('on');
  return { start, stop, destroy() { stop(); dead = true; canvas.removeEventListener('webglcontextlost', lost); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
}

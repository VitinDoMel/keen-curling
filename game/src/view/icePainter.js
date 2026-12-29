import { SHEET_LENGTH, SHEET_START } from '../rules/sheet.js';
import { createRandom } from '../rules/random.js';
import { HEIGHT, LONG } from './layout.js';
import { FULL_SCREEN_VERTEX_SHADER, ICE_FRAGMENT_SHADER } from './iceShader.js';

const NOISE_SIZE = 256;

/** Draws the lake with WebGL: once for the close view, once for the long view. */
export class IcePainter {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('This game needs WebGL 2.');
    this.canvas = canvas;
    this.gl = gl;
    this.program = buildProgram(gl);
    this.uniforms = Object.fromEntries(
      ['uView', 'uOrigin', 'uTime', 'uRead', 'uLong', 'uKeen', 'uNoise', 'uLake'].map((name) => [name, gl.getUniformLocation(this.program, name)]),
    );
    this.noise = createNoiseTexture(gl);
    this.lake = createLakeTexture(gl);
    this.keen = gl.createTexture();
    this.seenVersion = -1;
    this.seenIce = null;
    gl.bindVertexArray(gl.createVertexArray());
  }

  /** Sends what the ice remembers to the graphics card, only when it has changed. */
  uploadMemory(ice) {
    if (ice === this.seenIce && ice.version === this.seenVersion) return;
    const { gl } = this;
    const cells = ice.keen.length;
    this.bytes ??= new Uint8Array(cells * 2);
    for (let i = 0; i < cells; i++) {
      this.bytes[i * 2] = ice.keen[i] * 255;
      this.bytes[i * 2 + 1] = ice.brushed[i] * 255;
    }
    gl.bindTexture(gl.TEXTURE_2D, this.keen);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, ice.columns, ice.rows, 0, gl.RG, gl.UNSIGNED_BYTE, this.bytes);
    gl.generateMipmap(gl.TEXTURE_2D);
    setFilters(gl, gl.CLAMP_TO_EDGE);
    this.seenIce = ice;
    this.seenVersion = ice.version;
  }

  paint({ ice, camera, fit, time, read }) {
    const { gl, uniforms, canvas } = this;
    this.uploadMemory(ice);
    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.keen);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.noise);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.lake);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(uniforms.uLake, 2);
    gl.uniform1i(uniforms.uKeen, 0);
    gl.uniform1i(uniforms.uNoise, 1);
    gl.uniform1f(uniforms.uTime, time);
    gl.uniform1f(uniforms.uRead, read);

    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(uniforms.uLong, 0);
    gl.uniform2f(uniforms.uOrigin, fit.left, fit.top);
    gl.uniform4f(uniforms.uView, camera.left, camera.top, camera.metre * fit.scale, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (camera.trayDrop < HEIGHT - LONG.y) this.paintLongView(fit, camera.trayDrop);
  }

  /** The whole sheet in the tray, painted by the same shader. */
  paintLongView(fit, drop) {
    const { gl, uniforms, canvas } = this;

    const box = {
      x: fit.left + LONG.x * fit.scale, y: fit.top + (LONG.y + drop) * fit.scale,
      width: LONG.width * fit.scale, height: LONG.height * fit.scale,
    };
    const scale = box.width / SHEET_LENGTH;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.round(box.x), Math.round(canvas.height - box.y - box.height), Math.round(box.width), Math.round(box.height));
    gl.uniform1f(uniforms.uLong, 1);
    gl.uniform2f(uniforms.uOrigin, box.x, box.y);
    gl.uniform4f(uniforms.uView, SHEET_START, -box.height / 2 / scale, scale, canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

function buildProgram(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, FULL_SCREEN_VERTEX_SHADER], [gl.FRAGMENT_SHADER, ICE_FRAGMENT_SHADER]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}

function setFilters(gl, wrap) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
}

/** Red: sharp grain, for pebble. Green: soft clouds that tile, for snow, cracks and shimmer. */
function createNoiseTexture(gl) {
  const random = createRandom(77);
  const pixels = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 2);
  const clouds = tilingClouds(random);
  for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i++) {
    pixels[i * 2] = random.next() * 255;
    pixels[i * 2 + 1] = clouds[i] * 255;
  }
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, NOISE_SIZE, NOISE_SIZE, 0, gl.RG, gl.UNSIGNED_BYTE, pixels);
  gl.generateMipmap(gl.TEXTURE_2D);
  setFilters(gl, gl.REPEAT);
  return texture;
}

/** What the lake froze with: long jagged cracks in red, strings of bubbles in green. */
function createLakeTexture(gl) {
  const canvas = new OffscreenCanvas(4096, 416);
  const ctx = canvas.getContext('2d');
  const random = createRandom(31);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 34; i++) {
    crack(ctx, random, random.range(0, canvas.width), random.range(0, canvas.height), random.range(0, Math.PI * 2), random.range(1.2, 2.6), 26);
  }
  for (let i = 0; i < 46; i++) {
    const x = random.range(0, canvas.width);
    const y = random.range(0, canvas.height);
    for (let n = 0; n < 9; n++) {
      ctx.beginPath();
      ctx.arc(x + random.gauss(16), y + random.gauss(16), random.range(1, 4.6), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0,${Math.round(random.range(90, 230))},0,1)`;
      ctx.fill();
    }
  }
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  setFilters(gl, gl.CLAMP_TO_EDGE);
  return texture;
}

function crack(ctx, random, x, y, heading, width, steps) {
  let angle = heading;
  for (let i = 0; i < steps && width > 0.4; i++) {
    const length = random.range(14, 46);
    const nextX = x + Math.cos(angle) * length;
    const nextY = y + Math.sin(angle) * length;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(nextX, nextY);
    ctx.lineWidth = width;
    ctx.strokeStyle = `rgba(${Math.round(70 + width * 60)},0,0,1)`;
    ctx.stroke();
    x = nextX;
    y = nextY;
    angle = heading + random.gauss(0.38);
    width *= 0.95;
    if (random.next() < 0.13) crack(ctx, random, x, y, heading + random.pick([-1, 1]) * random.range(0.5, 1.1), width * 0.65, 8);
  }
}

function tilingClouds(random) {
  const total = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  for (const [cells, weight] of [[8, 0.5], [16, 0.27], [32, 0.15], [64, 0.08]]) {
    const lattice = Float32Array.from({ length: cells * cells }, () => random.next());
    const at = (x, y) => lattice[(y % cells) * cells + (x % cells)];
    const ease = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < NOISE_SIZE; y++) {
      for (let x = 0; x < NOISE_SIZE; x++) {
        const gx = (x * cells) / NOISE_SIZE;
        const gy = (y * cells) / NOISE_SIZE;
        const ix = Math.floor(gx);
        const iy = Math.floor(gy);
        const fx = ease(gx - ix);
        const fy = ease(gy - iy);
        const upper = at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx;
        const lower = at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx;
        total[y * NOISE_SIZE + x] += weight * (upper * (1 - fy) + lower * fy);
      }
    }
  }
  return total;
}

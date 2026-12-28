/**
 * Camera and renderer behind the lot map.
 *
 * Positions are in "map units": the picture is 1 wide and `aspect` high. The
 * camera looks straight down at (x, y), turned `r` radians, with the picture
 * `size.sw * k` pixels wide. WebGL draws the picture so it can turn and dive
 * at full frame rate with real motion blur, which a scaled <img> cannot do.
 */
export interface Camera { x: number; y: number; k: number; r: number }
export interface FrameSize { w: number; h: number; sw: number }
export interface MapDetail { base: string; width: number; height: number; tile: number; tiles: string[] }

export const toScreen = (cam: Camera, size: FrameSize, x: number, y: number): [number, number] => {
  const s = size.sw * cam.k, c = Math.cos(cam.r), n = Math.sin(cam.r), dx = (x - cam.x) * s, dy = (y - cam.y) * s;
  return [size.w / 2 + dx * c - dy * n, size.h / 2 + dx * n + dy * c];
};

export const toMap = (cam: Camera, size: FrameSize, sx: number, sy: number): [number, number] => {
  const s = size.sw * cam.k, c = Math.cos(cam.r), n = Math.sin(cam.r), dx = sx - size.w / 2, dy = sy - size.h / 2;
  return [cam.x + (dx * c + dy * n) / s, cam.y + (-dx * n + dy * c) / s];
};

/** Smallest zoom at which the turned picture still covers the whole frame. */
export const minZoom = (size: FrameSize, aspect: number, r: number) => {
  const c = Math.abs(Math.cos(r)), n = Math.abs(Math.sin(r));
  return Math.max((c * size.w + n * size.h) / size.sw, (n * size.w + c * size.h) / (size.sw * aspect));
};

export function clampCamera(cam: Camera, size: FrameSize, aspect: number, maxK: number) {
  cam.k = Math.min(maxK, Math.max(minZoom(size, aspect, cam.r), cam.k));
  const s = size.sw * cam.k * 2, c = Math.abs(Math.cos(cam.r)), n = Math.abs(Math.sin(cam.r));
  const hx = Math.min(0.5, (c * size.w + n * size.h) / s), hy = Math.min(aspect / 2, (n * size.w + c * size.h) / s);
  cam.x = Math.min(1 - hx, Math.max(hx, cam.x));
  cam.y = Math.min(aspect - hy, Math.max(hy, cam.y));
}

/**
 * The flight between two cameras, as a function of progress (0–1). It dives
 * onto the closer of the two views, whose center glides in a straight line on
 * screen while the picture grows and turns around it. Going back is exactly
 * the same flight in reverse.
 */
export function flightPath(from: Camera, to: Camera, size: FrameSize): (t: number) => Camera {
  const inward = to.k >= from.k;
  const near = inward ? to : from, far = inward ? from : to;
  const turn = Math.atan2(Math.sin(to.r - from.r), Math.cos(to.r - from.r));
  const [ax, ay] = toScreen(far, size, near.x, near.y);
  const ox = ax - size.w / 2, oy = ay - size.h / 2;
  // Hopping between neighbours rises a little on the way, like a drone would.
  const hop = Math.abs(Math.log(to.k / from.k)) < 0.7 ? Math.min(0.42, Math.hypot(ox, oy) / size.w / 1.6) : 0;
  return t => {
    if (t >= 1) return { ...to };
    const r = from.r + turn * t;
    const k = from.k * Math.pow(to.k / from.k, t) * (1 - hop * Math.sin(Math.PI * t));
    const left = inward ? 1 - t : t;
    const a = r - far.r, dx = (ox * Math.cos(a) - oy * Math.sin(a)) * left, dy = (ox * Math.sin(a) + oy * Math.cos(a)) * left;
    const s = size.sw * k, c = Math.cos(r), n = Math.sin(r);
    return { x: near.x - (dx * c + dy * n) / s, y: near.y - (-dx * n + dy * c) / s, k, r };
  };
}

const VERTEX = `#version 300 es
in vec2 corner; uniform vec4 rect, uvRect; uniform mat3 view; out vec2 uv;
void main(){ uv = uvRect.xy + corner * uvRect.zw; gl_Position = vec4((view * vec3(rect.xy + corner * rect.zw, 1.0)).xy, 0.0, 1.0); }`;
const FRAGMENT = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D picture; uniform float alpha; out vec4 color;
void main(){ color = vec4(texture(picture, uv).rgb, alpha); }`;

const IDENTITY = new Float32Array([2, 0, 0, 0, 2, 0, -1, -1, 1]);

interface Tile { x: number; y: number; w: number; h: number; url: string; state: "idle" | "loading" | "ready"; texture: WebGLTexture | null; born: number; used: number }

export class MapScene {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private at: Record<"rect" | "uvRect" | "view" | "alpha", WebGLUniformLocation | null>;
  private base: WebGLTexture | null = null;
  private buffer: { frame: WebGLFramebuffer; texture: WebGLTexture } | null = null;
  private tiles: Tile[] = [];
  private uploads: { tile: Tile; bitmap: ImageBitmap }[] = [];
  private size: FrameSize = { w: 1, h: 1, sw: 1 };
  private dpr = 1;
  private frame = 0;
  private last: Camera | null = null;
  private dead = false;

  /** Null when the browser cannot run WebGL 2; the plain picture stays then. */
  static create(canvas: HTMLCanvasElement, aspect: number, maxTiles: number): MapScene | null {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, powerPreference: "high-performance" });
    return gl && !gl.isContextLost() ? new MapScene(canvas, gl, aspect, maxTiles) : null;
  }

  private constructor(private canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, private aspect: number, private maxTiles: number) {
    this.gl = gl;
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.bindAttribLocation(program, 0, "corner");
    gl.linkProgram(program);
    gl.useProgram(program);
    this.program = program;
    const find = (name: string) => gl.getUniformLocation(program, name);
    this.at = { rect: find("rect"), uvRect: find("uvRect"), view: find("view"), alpha: find("alpha") };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    // The canvas itself stays opaque whatever the layers' alpha is.
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  async load(url: string) {
    const bitmap = await fetchBitmap(url);
    if (this.dead) return bitmap.close();
    this.base = this.upload(bitmap, this.gl.MIRRORED_REPEAT);
    this.redraw();
  }

  setDetail(detail: MapDetail, folder: string) {
    const scale = 1 / detail.width;
    this.tiles = detail.tiles.map(name => {
      const [column, row] = name.split("-").map(Number);
      const px = column * detail.tile, py = row * detail.tile;
      return {
        x: px * scale, y: py * scale,
        w: Math.min(detail.tile, detail.width - px) * scale, h: Math.min(detail.tile, detail.height - py) * scale,
        url: `${folder}/${name}.webp`, state: "idle", texture: null, born: 0, used: 0,
      };
    });
  }

  resize(size: FrameSize) {
    this.size = size;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(size.w * this.dpr), h = Math.round(size.h * this.dpr);
    if (this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.dropBuffer();
  }

  /** Starts loading the detail that `cam` will show, before getting there. */
  prefetch(cam: Camera) {
    // Seen from afar the base picture already has more pixels than the screen.
    if (this.size.sw * cam.k * this.dpr < 2600) return;
    const { w, h } = this.size;
    const corners = [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => toMap(cam, this.size, x, y));
    const xs = corners.map(c => c[0]), ys = corners.map(c => c[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const now = performance.now();
    for (const tile of this.tiles) {
      if (tile.x > x1 || tile.x + tile.w < x0 || tile.y > y1 || tile.y + tile.h < y0) continue;
      tile.used = now;
      if (tile.state !== "idle") continue;
      tile.state = "loading";
      fetchBitmap(tile.url).then(bitmap => {
        if (this.dead) return bitmap.close();
        this.uploads.push({ tile, bitmap });
        this.redraw();
      }).catch(() => { tile.state = "idle"; });
    }
  }

  /** Draws one view, or several in a row blended together as motion blur. */
  draw(cams: Camera[]) {
    if (!this.base || this.dead) return;
    const { gl } = this;
    this.last = cams[cams.length - 1];
    // One upload per frame, so a flight never stutters while detail arrives.
    const next = this.uploads.shift();
    if (next) {
      next.tile.texture = this.upload(next.bitmap, gl.CLAMP_TO_EDGE);
      next.tile.state = "ready";
      next.tile.born = performance.now();
      this.evict();
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    let settling = false;
    if (cams.length === 1) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      settling = this.paint(cams[0]);
    } else {
      const buffer = this.buffer ?? this.createBuffer();
      cams.forEach((cam, i) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, buffer.frame);
        this.paint(cam);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.uniformMatrix3fv(this.at.view, false, IDENTITY);
        this.quad(buffer.texture, [0, 0, 1, 1], [0, 0, 1, 1], 1 / (i + 1));
      });
    }
    if (settling || this.uploads.length) this.redraw();
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.frame);
    this.dropBuffer();
    this.uploads.forEach(u => u.bitmap.close());
    this.tiles.forEach(t => this.gl.deleteTexture(t.texture));
    this.gl.deleteTexture(this.base);
    this.gl.deleteProgram(this.program);
  }

  private redraw() {
    if (this.frame || this.dead) return;
    this.frame = requestAnimationFrame(() => { this.frame = 0; if (this.last) this.draw([this.last]); });
  }

  /** Returns true while freshly loaded detail is still fading in. */
  private paint(cam: Camera) {
    const { gl, aspect } = this;
    const { w, h, sw } = this.size;
    const s = sw * cam.k, c = Math.cos(cam.r) * s, n = Math.sin(cam.r) * s;
    const ex = -(cam.x * c - cam.y * n), ey = -(cam.x * n + cam.y * c);
    gl.uniformMatrix3fv(this.at.view, false, new Float32Array([
      (2 * c) / w, (-2 * n) / h, 0,
      (-2 * n) / w, (-2 * c) / h, 0,
      (2 * ex) / w, (-2 * ey) / h, 1,
    ]));
    // Three pictures wide and mirrored, so turning never uncovers an edge.
    this.quad(this.base!, [-1, -aspect, 3, 3 * aspect], [-1, -1, 3, 3], 1);
    if (s * this.dpr < 2600) return false;
    let settling = false;
    const now = performance.now();
    for (const tile of this.tiles) {
      if (!tile.texture) continue;
      const age = Math.min(1, (now - tile.born) / 260);
      if (age < 1) settling = true;
      this.quad(tile.texture, [tile.x, tile.y, tile.w, tile.h], [0, 0, 1, 1], age);
    }
    return settling;
  }

  private quad(texture: WebGLTexture, rect: number[], uv: number[], alpha: number) {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform4fv(this.at.rect, rect);
    gl.uniform4fv(this.at.uvRect, uv);
    gl.uniform1f(this.at.alpha, alpha);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private upload(bitmap: ImageBitmap, wrap: number) {
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    bitmap.close();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return texture;
  }

  /** Detail is heavy on graphics memory: the least recently seen goes first. */
  private evict() {
    const ready = this.tiles.filter(t => t.texture).sort((a, b) => a.used - b.used);
    ready.slice(0, Math.max(0, ready.length - this.maxTiles)).forEach(tile => {
      this.gl.deleteTexture(tile.texture);
      tile.texture = null;
      tile.state = "idle";
    });
  }

  private createBuffer() {
    const { gl } = this;
    const texture = gl.createTexture()!, frame = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, this.canvas.width, this.canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return (this.buffer = { frame, texture });
  }

  private dropBuffer() {
    if (!this.buffer) return;
    this.gl.deleteFramebuffer(this.buffer.frame);
    this.gl.deleteTexture(this.buffer.texture);
    this.buffer = null;
  }
}

async function fetchBitmap(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return createImageBitmap(await response.blob());
}

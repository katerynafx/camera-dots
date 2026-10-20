/**
 * "Cover" fit: which fraction of the source picture is visible on a screen of another aspect.
 * Returns { sw, sh } (1 = the whole width / height is visible).
 */
export function visibleFraction(srcAspect, screenAspect) {
  return screenAspect > srcAspect ? { sw: 1, sh: srcAspect / screenAspect } : { sw: screenAspect / srcAspect, sh: 1 };
}

/**
 * Screen point (nx, ny in 0..1) -> source coordinate (u, v in 0..1).
 * Framing zooms around the screen centre, then shifts (camX / camY in screen fractions).
 * Outside the picture u is -1 (empty), except below it: the bottom row continues down,
 * so shoulders still run off the screen edge when zoomed out.
 */
export function mapPoint(nx, ny, { camZoom, camX, camY, mirror }, sw, sh) {
  const fx = 0.5 + (nx - 0.5 - camX) / camZoom;
  const fy = 0.5 + (ny - 0.5 - camY) / camZoom;
  const vu = (1 - sw) / 2 + fx * sw;
  const u = fx < 0 || fx > 1 || fy < 0 ? -1 : mirror ? 1 - vu : vu;
  const v = Math.min(1, (1 - sh) / 2 + fy * sh);
  return [u, v];
}

/** The dot grid: one spring-mounted dot per cell, stored in flat typed arrays. */
export class Grid {
  constructor() {
    this.n = 0;
  }

  build(W, H, spacing) {
    this.W = W;
    this.H = H;
    this.spacing = spacing;
    this.cols = Math.ceil(W / spacing);
    this.rows = Math.ceil(H / spacing);
    const n = (this.n = this.cols * this.rows);
    for (const k of ['hx', 'hy', 'x', 'y', 'vx', 'vy', 'r', 'u', 'v', 'prev']) this[k] = new Float32Array(n);
    for (let j = 0, i = 0; j < this.rows; j++) {
      for (let k = 0; k < this.cols; k++, i++) {
        this.hx[i] = this.x[i] = k * spacing + spacing / 2;
        this.hy[i] = this.y[i] = j * spacing + spacing / 2;
      }
    }
  }

  /** Work out where every dot samples the source picture. */
  map(params, srcW, srcH) {
    if (!this.n || !srcW) return;
    const { sw, sh } = visibleFraction(srcW / srcH, this.W / this.H);
    for (let i = 0; i < this.n; i++) {
      const [u, v] = mapPoint(this.hx[i] / this.W, this.hy[i] / this.H, params, sw, sh);
      this.u[i] = u;
      this.v[i] = v;
    }
  }
}

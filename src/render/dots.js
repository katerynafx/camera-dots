/** Dot radius for one cell: person confidence times a brightness term (dark = big unless inverted). */
export function dotRadius(person, lum, params, maxR) {
  if (params.invert) lum = 1 - lum;
  const p = person > params.threshold ? person : params.showAll ? 0.15 : 0;
  return maxR * p * (1 - params.contrast + params.contrast * (1 - lum));
}

/** ASCII shape: a dot of radius rr (0..maxR) picks a character, small = light, big = dense. */
export function asciiChar(chars, rr, maxR) {
  return chars[Math.min(chars.length - 1, Math.max(0, Math.round((rr / maxR) * (chars.length - 1))))];
}

function shapePath(c, shape, px, py, rr) {
  if (shape === 'square') c.rect(px - rr, py - rr, rr * 2, rr * 2);
  else if (shape === 'diamond') {
    c.moveTo(px, py - rr);
    c.lineTo(px + rr, py);
    c.lineTo(px, py + rr);
    c.lineTo(px - rr, py);
    c.closePath();
  } else {
    c.moveTo(px + rr, py);
    c.arc(px, py, rr, 0, Math.PI * 2);
  }
}

/**
 * One step for every dot: sample the person mask and brightness, move it (spring home plus the
 * cursor force), draw it. Returns what the sound and the page need to know about this frame.
 */
export function stepDots(ctx, { grid, frame, pointer, params, color, fresh }) {
  const { n, hx, hy, x, y, vx, vy, r, u, v, prev, W, H } = grid;
  const { mask, mw, mh, pix, pw, ph } = frame;
  const s = grid.spacing,
    maxR = s * params.dotSize;
  const R = params.mouseRadius,
    R2 = R * R;
  const force = params.mouseForce * (pointer.down ? 2.5 : 1);
  const { dx: mdx, dy: mdy, speed: mouseSpeed } = pointer.delta();
  const sign = params.mouseMode === 'attract' ? -1 : 1;
  const swirl = params.mouseMode === 'swirl';
  const shape = params.shape,
    ring = shape === 'ring',
    ascii = shape === 'ascii';
  const chars = [...(params.asciiChars || ' #')];
  const camColor = params.camColor;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = ctx.strokeStyle = color;
  if (ascii) {
    ctx.font = `${params.asciiBold ? 700 : 400} ${(maxR * 1.9).toFixed(1)}px "${params.asciiFont}", Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
  }
  if (!camColor) ctx.beginPath();

  let count = 0,
    sumX = 0,
    sumY = 0,
    motion = 0,
    motX = 0,
    motY = 0,
    mouseHits = 0;
  const ready = frame.ready;

  for (let i = 0; i < n; i++) {
    // sample person + brightness at this dot's home
    let target = 0,
      cr = 0,
      cg = 0,
      cb = 0;
    if (ready && u[i] >= 0) {
      const person = mask[Math.min(mh - 1, (v[i] * mh) | 0) * mw + Math.min(mw - 1, (u[i] * mw) | 0)];
      const pi = (Math.min(ph - 1, (v[i] * ph) | 0) * pw + Math.min(pw - 1, (u[i] * pw) | 0)) * 4;
      cr = pix[pi];
      cg = pix[pi + 1];
      cb = pix[pi + 2];
      target = dotRadius(person, (0.299 * cr + 0.587 * cg + 0.114 * cb) / 255, params, maxR);
      if (person > params.threshold) {
        count++;
        sumX += hx[i];
        sumY += hy[i];
      }
      if (fresh) {
        const d = Math.abs(person - prev[i]);
        motion += d;
        motX += hx[i] * d;
        motY += hy[i] * d;
        prev[i] = person;
      }
    }
    r[i] += (target - r[i]) * params.response;

    // physics: spring home + cursor force
    let ax = (hx[i] - x[i]) * params.spring,
      ay = (hy[i] - y[i]) * params.spring;
    const dx = x[i] - pointer.x,
      dy = y[i] - pointer.y,
      d2 = dx * dx + dy * dy;
    if (d2 < R2 && d2 > 0.01) {
      const d = Math.sqrt(d2),
        f = (1 - d / R) * force;
      if (swirl) {
        ax += (-dy / d) * f * 4 + (dx / d) * f;
        ay += (dx / d) * f * 4 + (dy / d) * f;
      } else {
        ax += sign * (dx / d) * f * 4;
        ay += sign * (dy / d) * f * 4;
      }
      ax += mdx * f * 0.08;
      ay += mdy * f * 0.08;
      if (r[i] > 0.5) mouseHits++;
    }
    vx[i] = (vx[i] + ax) * params.damping;
    vy[i] = (vy[i] + ay) * params.damping;
    x[i] += vx[i];
    y[i] += vy[i];

    // draw
    const rr = r[i];
    if (rr < 0.4) continue;
    if (ascii) {
      const ch = asciiChar(chars, rr, maxR);
      if (ch === ' ') continue;
      if (camColor) ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillText(ch, x[i], y[i]);
    } else if (camColor) {
      ctx.fillStyle = ctx.strokeStyle = `rgb(${cr},${cg},${cb})`;
      ctx.beginPath();
      shapePath(ctx, shape, x[i], y[i], rr);
      if (ring) {
        ctx.lineWidth = Math.max(0.6, rr * 0.35);
        ctx.stroke();
      } else ctx.fill();
    } else shapePath(ctx, shape, x[i], y[i], rr);
  }
  if (!camColor && !ascii) {
    if (ring) {
      ctx.lineWidth = Math.max(0.6, maxR * 0.2);
      ctx.stroke();
    } else ctx.fill();
  }

  return {
    presence: n ? count / n : 0,
    cx: count ? sumX / count / W : 0.5,
    cy: count ? sumY / count / H : 0.5,
    motion: fresh && n ? motion / n : null, // null between camera frames
    mx: motion ? motX / motion / W : 0.5,
    my: motion ? motY / motion / H : 0.5,
    mouseHits,
    mouseSpeed,
  };
}

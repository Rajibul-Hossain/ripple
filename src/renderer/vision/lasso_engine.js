const MIN_POINT_DISTANCE = 2.5;
const MIN_SELECTION_PX = 24;
const CROP_PADDING_PX = 8;
const MAX_PARTICLES = 80;

const SPECTRUM_STOPS = [
  [56, 189, 248], // sky cyan
  [129, 140, 248], // indigo
  [217, 70, 239], // orchid magenta
  [251, 113, 133], // coral rose
  [251, 191, 36], // warm amber
  [56, 189, 248], // loop back
];

export function distance_between(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function should_record_point(points, next) {
  if (points.length === 0) return true;
  return (
    distance_between(points[points.length - 1], next) >= MIN_POINT_DISTANCE
  );
}

function sample_spectrum(t) {
  const wrapped = ((t % 1) + 1) % 1;
  const scaled = wrapped * (SPECTRUM_STOPS.length - 1);
  const idx = Math.floor(scaled);
  const frac = scaled - idx;
  const c0 = SPECTRUM_STOPS[idx];
  const c1 = SPECTRUM_STOPS[Math.min(idx + 1, SPECTRUM_STOPS.length - 1)];

  return {
    r: Math.round(c0[0] + (c1[0] - c0[0]) * frac),
    g: Math.round(c0[1] + (c1[1] - c0[1]) * frac),
    b: Math.round(c0[2] + (c1[2] - c0[2]) * frac),
  };
}

/**
 * Generates dense, silky Catmull-Rom spline samples from raw pointer coordinates.
 */
function build_smooth_spline(points, subdivisions = 4) {
  if (points.length < 3) return points;
  const out = [];

  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    for (let s = 0; s < subdivisions; s += 1) {
      const t = s / subdivisions;
      const t2 = t * t;
      const t3 = t2 * t;

      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);

      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);

      const speed = p1.speed + (p2.speed - p1.speed) * t;
      out.push({ x, y, speed });
    }
  }

  out.push(points[points.length - 1]);
  return out;
}

export function spawn_sparkles(
  particles,
  x,
  y,
  vx,
  vy,
  count = 2,
  burst = false,
) {
  for (let i = 0; i < count; i += 1) {
    if (particles.length >= MAX_PARTICLES) {
      particles.shift();
    }
    const angle = burst
      ? Math.random() * Math.PI * 2
      : Math.atan2(vy, vx) + (Math.random() - 0.5) * 2.2;
    const mag = burst ? 0.9 + Math.random() * 2.8 : 0.25 + Math.random() * 1.1;

    particles.push({
      x: x + (Math.random() - 0.5) * (burst ? 12 : 8),
      y: y + (Math.random() - 0.5) * (burst ? 12 : 8),
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag,
      size: burst ? 2.2 + Math.random() * 4.2 : 1.6 + Math.random() * 3.0,
      life: 0,
      max_life: burst ? 28 + Math.random() * 22 : 20 + Math.random() * 18,
      hue_offset: Math.random(),
      is_star: Math.random() > 0.35,
      spin: (Math.random() - 0.5) * 0.12,
      angle: Math.random() * Math.PI,
    });
  }
}

function draw_four_point_star(ctx, x, y, radius, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  const inner = radius * 0.24;
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? radius : inner;
    const a = (i * Math.PI) / 4;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * Full-frame 60fps animation renderer for the active lasso ribbon + sparkles.
 */
export function render_vision_frame(ctx, state, now_ms, dpr) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);

  const { points, particles, fade_alpha = 1, active_tip = null } = state;
  const time_s = now_ms * 0.001;

  ctx.save();
  ctx.scale(dpr, dpr);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (points.length >= 2 && fade_alpha > 0.01) {
    const spline = build_smooth_spline(points, 3);
    const total = spline.length;

    // Pass 1 & 2: Additive multi-band prismatic glow along arc length
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 1; i < total; i += 1) {
      const prev = spline[i - 1];
      const curr = spline[i];
      const progress = i / (total - 1);

      // Smooth entry taper at tail + energetic swell near active cursor tip
      const tail_taper = Math.min(1, progress * 7);
      const head_boost = 0.85 + 0.35 * Math.pow(progress, 3);
      const speed_factor = Math.max(
        0.78,
        Math.min(1.22, 1.15 - (curr.speed || 0) * 0.008),
      );
      const base_w = tail_taper * head_boost * speed_factor;

      const color = sample_spectrum(progress * 1.15 - time_s * 0.55);

      // Wide atmospheric halo
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${(0.11 * fade_alpha).toFixed(3)})`;
      ctx.lineWidth = 22 * base_w;
      ctx.stroke();

      // Saturated plasma ribbon
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.strokeStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${(0.42 * fade_alpha).toFixed(3)})`;
      ctx.lineWidth = 8.5 * base_w;
      ctx.stroke();
    }

    // Pass 3: Luminous white-hot inner filament
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.moveTo(spline[0].x, spline[0].y);
    for (let i = 1; i < total; i += 1) {
      ctx.lineTo(spline[i].x, spline[i].y);
    }
    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.95 * fade_alpha).toFixed(3)})`;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Pass 4: Radiant leading cursor orb
    if (active_tip && fade_alpha > 0.2) {
      const pulse = 1 + Math.sin(time_s * 11) * 0.14;
      const tip_color = sample_spectrum(-time_s * 0.7);
      const grad = ctx.createRadialGradient(
        active_tip.x,
        active_tip.y,
        0,
        active_tip.x,
        active_tip.y,
        22 * pulse,
      );
      grad.addColorStop(
        0,
        `rgba(255, 255, 255, ${(0.95 * fade_alpha).toFixed(3)})`,
      );
      grad.addColorStop(
        0.35,
        `rgba(${tip_color.r}, ${tip_color.g}, ${tip_color.b}, ${(0.65 * fade_alpha).toFixed(3)})`,
      );
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');

      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(active_tip.x, active_tip.y, 22 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Pass 5: Update and render living sparkle particles
  ctx.globalCompositeOperation = 'lighter';
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.life += 1;
    if (p.life >= p.max_life) {
      particles.splice(i, 1);
      continue;
    }

    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.angle += p.spin;

    const life_ratio = p.life / p.max_life;
    const alpha = Math.sin(life_ratio * Math.PI) * 0.92;
    const color = sample_spectrum(p.hue_offset + time_s * 0.4);
    const radius = p.size * (0.65 + 0.55 * Math.sin(life_ratio * Math.PI));

    ctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${(alpha * 0.65).toFixed(3)})`;
    if (p.is_star) {
      draw_four_point_star(ctx, p.x, p.y, radius * 1.75, p.angle);
      ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.92).toFixed(3)})`;
      draw_four_point_star(ctx, p.x, p.y, radius * 0.95, p.angle);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function compute_selection_rect(points, viewport_w, viewport_h) {
  if (!points || points.length < 2) return null;

  let min_x = Infinity;
  let min_y = Infinity;
  let max_x = -Infinity;
  let max_y = -Infinity;

  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    if (p.x < min_x) min_x = p.x;
    if (p.y < min_y) min_y = p.y;
    if (p.x > max_x) max_x = p.x;
    if (p.y > max_y) max_y = p.y;
  }

  const x = Math.max(0, Math.floor(min_x - CROP_PADDING_PX));
  const y = Math.max(0, Math.floor(min_y - CROP_PADDING_PX));
  const right = Math.min(viewport_w, Math.ceil(max_x + CROP_PADDING_PX));
  const bottom = Math.min(viewport_h, Math.ceil(max_y + CROP_PADDING_PX));

  const width = right - x;
  const height = bottom - y;

  if (width < MIN_SELECTION_PX || height < MIN_SELECTION_PX) {
    return null;
  }

  return { x, y, width, height };
}

export function crop_image_region(image_el, rect, viewport_w, viewport_h) {
  if (!image_el || !rect || !viewport_w || !viewport_h) return null;
  if (!image_el.naturalWidth || !image_el.naturalHeight) return null;

  const scale_x = image_el.naturalWidth / viewport_w;
  const scale_y = image_el.naturalHeight / viewport_h;

  const sx = Math.max(0, Math.round(rect.x * scale_x));
  const sy = Math.max(0, Math.round(rect.y * scale_y));
  const sw = Math.min(
    image_el.naturalWidth - sx,
    Math.round(rect.width * scale_x),
  );
  const sh = Math.min(
    image_el.naturalHeight - sy,
    Math.round(rect.height * scale_y),
  );

  if (sw <= 0 || sh <= 0) return null;

  const offscreen = document.createElement('canvas');
  offscreen.width = sw;
  offscreen.height = sh;

  const ctx = offscreen.getContext('2d', { alpha: false });
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image_el, sx, sy, sw, sh, 0, 0, sw, sh);

  return offscreen.toDataURL('image/png');
}

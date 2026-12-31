function to_hex(n) {
  return Math.max(0, Math.min(255, Math.round(n)))
    .toString(16)
    .padStart(2, '0');
}

function rgb_to_hex(r, g, b) {
  return `#${to_hex(r)}${to_hex(g)}${to_hex(b)}`.toUpperCase();
}

function color_dist_sq(a, b) {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return dr * dr + dg * dg + db * db;
}

/**
 * Extracts distinct dominant hex swatches directly from an Electron nativeImage.
 */
export function extract_palette_from_image(native_img, max_colors = 5) {
  if (!native_img || native_img.isEmpty()) return [];

  const thumb = native_img.resize({ width: 48, height: 48, quality: 'good' });
  const bitmap = thumb.toBitmap(); // BGRA byte order on Windows
  const buckets = new Map();

  for (let i = 0; i < bitmap.length; i += 4) {
    const b = bitmap[i];
    const g = bitmap[i + 1];
    const r = bitmap[i + 2];
    const a = bitmap[i + 3];
    if (a < 180) continue;

    // 4-bit per channel quantization
    const qr = r >> 4;
    const qg = g >> 4;
    const qb = b >> 4;
    const key = (qr << 8) | (qg << 4) | qb;

    let entry = buckets.get(key);
    if (!entry) {
      entry = { r: 0, g: 0, b: 0, count: 0 };
      buckets.set(key, entry);
    }
    entry.r += r;
    entry.g += g;
    entry.b += b;
    entry.count += 1;
  }

  const ranked = Array.from(buckets.values())
    .map((entry) => {
      const r = entry.r / entry.count;
      const g = entry.g / entry.count;
      const b = entry.b / entry.count;
      const max_c = Math.max(r, g, b);
      const min_c = Math.min(r, g, b);
      const sat = max_c === 0 ? 0 : (max_c - min_c) / max_c;
      return {
        r,
        g,
        b,
        count: entry.count,
        score: entry.count * (0.65 + sat * 1.15),
      };
    })
    .sort((a, b) => b.score - a.score);

  const picked = [];
  const min_dist_sq = 38 * 38;

  for (let i = 0; i < ranked.length && picked.length < max_colors; i += 1) {
    const cand = ranked[i];
    const too_close = picked.some((p) => color_dist_sq(p, cand) < min_dist_sq);
    if (!too_close) {
      picked.push(cand);
    }
  }

  return picked.map((c) => rgb_to_hex(c.r, c.g, c.b));
}

/**
 * Extracts instant smart entities from OCR text (URLs, emails, hex codes, code).
 */
export function analyze_ocr_text(raw_text = '') {
  const text = String(raw_text || '').trim();
  if (!text) return [];

  const entities = [];
  const url_match = text.match(/https?:\/\/[^\s)>"']+/i);
  if (url_match) {
    entities.push({ type: 'url', label: 'Open Link', value: url_match[0] });
  }

  const email_match = text.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i);
  if (email_match) {
    entities.push({
      type: 'email',
      label: email_match[0],
      value: email_match[0],
    });
  }

  const hex_match = text.match(/#[0-9a-f]{6}\b/i);
  if (hex_match) {
    entities.push({
      type: 'color',
      label: hex_match[0].toUpperCase(),
      value: hex_match[0].toUpperCase(),
    });
  }

  if (/[{};]|=>|\b(const|function|class|import|def|return)\b/.test(text)) {
    entities.push({ type: 'code', label: 'Code Detected', value: text });
  }

  return entities;
}

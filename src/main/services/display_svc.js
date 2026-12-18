import { window_cfg } from '../../shared/constants.js';

export function list_displays(screen_api) {
  if (!screen_api) return [];
  const primary = screen_api.getPrimaryDisplay?.();
  const all = screen_api.getAllDisplays?.() || (primary ? [primary] : []);

  return all.map((disp, idx) => {
    const is_primary = Boolean(primary && disp.id === primary.id);
    const width = disp.bounds?.width ?? disp.workArea?.width ?? 0;
    const height = disp.bounds?.height ?? disp.workArea?.height ?? 0;
    const base_label =
      typeof disp.label === 'string' && disp.label.trim()
        ? disp.label.trim()
        : `Display ${idx + 1}`;

    return {
      id: String(disp.id),
      label: is_primary ? `${base_label} (Primary)` : base_label,
      primary: is_primary,
      width,
      height,
    };
  });
}

export function resolve_display(screen_api, mode = 'primary') {
  const primary = screen_api?.getPrimaryDisplay?.();
  if (!screen_api || !primary) return null;

  if (mode === 'cursor') {
    const pt = screen_api.getCursorScreenPoint?.();
    const nearest = pt ? screen_api.getDisplayNearestPoint?.(pt) : null;
    return nearest || primary;
  }

  if (mode && mode !== 'primary') {
    const all = screen_api.getAllDisplays?.() || [];
    const match = all.find((d) => String(d.id) === String(mode));
    if (match) return match;
  }

  return primary;
}

export function compute_island_pos(
  display,
  width = window_cfg.canvas_w,
  top_offset = window_cfg.top_offset,
  notch_mode = false,
) {
  const fallback = { x: 0, y: 0, width: 1920, height: 1080 };
  if (notch_mode) {
    const area = display?.bounds || display?.workArea || fallback;
    return {
      x: Math.round(area.x + (area.width - width) / 2),
      y: Math.round(area.y),
    };
  }

  const area = display?.workArea || display?.bounds || fallback;
  return {
    x: Math.round(area.x + (area.width - width) / 2),
    y: Math.round(area.y + top_offset),
  };
}

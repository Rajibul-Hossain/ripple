import { window_cfg } from '../../../shared/constants.js';

export function calc_top_center(
  work_area,
  win_width,
  top_offset = window_cfg.top_offset,
) {
  const x = Math.round(work_area.x + (work_area.width - win_width) / 2);
  const y = Math.round(work_area.y + top_offset);
  return { x, y };
}

export function get_primary_pos(screen_api, win_width = window_cfg.canvas_w) {
  const { workArea } = screen_api.getPrimaryDisplay();
  return calc_top_center(workArea, win_width, window_cfg.top_offset);
}

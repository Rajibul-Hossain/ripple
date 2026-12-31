import { describe, expect, it } from 'vitest';
import {
  default_tab_index,
  tabs,
  window_cfg,
} from '../../src/shared/constants.js';
import {
  calc_top_center,
  get_primary_pos,
} from '../../src/main/platform/win32/window_pos.js';
describe('constants', () => {
  it('defines 11 tabs with dashboard as default', () => {
    expect(tabs).toHaveLength(11);
    expect(tabs[default_tab_index].id).toBe('dashboard');
    expect(tabs.some((tab) => tab.id === 'vision')).toBe(true);
    expect(tabs.some((tab) => tab.id === 'timer')).toBe(true);
  });
});

describe('win32 window positioning', () => {
  it('centers horizontally on a 1920x1080 display', () => {
    const pos = calc_top_center(
      { x: 0, y: 0, width: 1920, height: 1040 },
      440,
      8,
    );
    expect(pos).toEqual({ x: 740, y: 8 });
  });

  it('centers cleanly on a 1366x768 display', () => {
    const pos = calc_top_center(
      { x: 0, y: 0, width: 1366, height: 728 },
      440,
      8,
    );
    expect(pos).toEqual({ x: 463, y: 8 });
  });

  it('respects negative multi-monitor offsets and top taskbar workArea', () => {
    const pos = calc_top_center(
      { x: -1920, y: 40, width: 1920, height: 1040 },
      440,
      8,
    );
    expect(pos).toEqual({ x: -1180, y: 48 });
  });

  it('reads workArea from the Electron screen API', () => {
    const fake_screen = {
      getPrimaryDisplay: () => ({
        workArea: { x: 0, y: 0, width: 1920, height: 1040 },
      }),
    };
    expect(get_primary_pos(fake_screen)).toEqual({
      x: Math.round((1920 - window_cfg.canvas_w) / 2),
      y: window_cfg.top_offset,
    });
  });
});

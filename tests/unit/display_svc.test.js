import { describe, expect, it } from 'vitest';
import {
  compute_island_pos,
  list_displays,
  resolve_display,
} from '../../src/main/services/display_svc.js';

const mock_screen = {
  getPrimaryDisplay: () => ({
    id: 101,
    label: 'Built-in Display',
    bounds: { x: 0, y: 0, width: 1920, height: 1080 },
    workArea: { x: 0, y: 0, width: 1920, height: 1040 },
  }),
  getAllDisplays: () => [
    {
      id: 101,
      label: 'Built-in Display',
      bounds: { x: 0, y: 0, width: 1920, height: 1080 },
      workArea: { x: 0, y: 0, width: 1920, height: 1040 },
    },
    {
      id: 202,
      label: 'External Monitor',
      bounds: { x: 1920, y: 0, width: 2560, height: 1440 },
      workArea: { x: 1920, y: 0, width: 2560, height: 1400 },
    },
  ],
  getCursorScreenPoint: () => ({ x: 2400, y: 300 }),
  getDisplayNearestPoint: () => ({
    id: 202,
    workArea: { x: 1920, y: 0, width: 2560, height: 1400 },
  }),
};

describe('display_svc', () => {
  it('lists connected displays with primary label', () => {
    const list = list_displays(mock_screen);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({
      id: '101',
      label: 'Built-in Display (Primary)',
      primary: true,
    });
    expect(list[1]).toMatchObject({
      id: '202',
      label: 'External Monitor',
      primary: false,
    });
  });

  it('resolves primary, cursor, and explicit display id modes', () => {
    expect(resolve_display(mock_screen, 'primary').id).toBe(101);
    expect(resolve_display(mock_screen, 'cursor').id).toBe(202);
    expect(resolve_display(mock_screen, '202').id).toBe(202);
    expect(resolve_display(mock_screen, '999').id).toBe(101);
  });

  it('centers horizontally on the resolved monitor workArea in pill mode', () => {
    const pos = compute_island_pos(
      { workArea: { x: 1920, y: 40, width: 2560, height: 1400 } },
      440,
      8,
    );
    expect(pos).toEqual({ x: 2980, y: 48 });
  });

  it('pins flush to the top physical monitor bounds in notch mode', () => {
    const pos = compute_island_pos(
      {
        bounds: { x: 1920, y: 0, width: 2560, height: 1440 },
        workArea: { x: 1920, y: 40, width: 2560, height: 1400 },
      },
      440,
      8,
      true,
    );
    expect(pos).toEqual({ x: 2980, y: 0 });
  });
});

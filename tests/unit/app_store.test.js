import { beforeEach, describe, expect, it } from 'vitest';
import { default_tab_index, tabs } from '../../src/shared/constants.js';
import {
  clamp_tab,
  get_island_dims,
  use_app_store,
} from '../../src/renderer/store/use_app_store.js';

describe('clamp_tab', () => {
  it('clamps out-of-range and invalid tab indices', () => {
    expect(clamp_tab(-3)).toBe(0);
    expect(clamp_tab(99)).toBe(tabs.length - 1);
    expect(clamp_tab(Number.NaN)).toBe(default_tab_index);
  });
});

describe('get_island_dims', () => {
  it('returns collapsed pill dimensions by default', () => {
    expect(
      get_island_dims({
        expanded: false,
        active_tab: 1,
        standby_mode: false,
        large_standby: false,
      }),
    ).toEqual({ width: 144, height: 36, radius: 18 });
  });

  it('returns standby and large standby pill dimensions', () => {
    expect(
      get_island_dims({
        expanded: false,
        active_tab: 1,
        standby_mode: true,
        large_standby: false,
      }),
    ).toEqual({ width: 288, height: 36, radius: 18 });

    expect(
      get_island_dims({
        expanded: false,
        active_tab: 1,
        standby_mode: true,
        large_standby: true,
      }),
    ).toEqual({ width: 320, height: 46, radius: 23 });
  });

  it('returns dynamic heights for dashboard, tasks, and settings tabs', () => {
    const base = { expanded: true, standby_mode: false, large_standby: false };
    expect(get_island_dims({ ...base, active_tab: 1 })).toEqual({
      width: 376,
      height: 176,
      radius: 32,
    });
    expect(get_island_dims({ ...base, active_tab: 6 })).toEqual({
      width: 376,
      height: 236,
      radius: 32,
    });
    expect(get_island_dims({ ...base, active_tab: 7 })).toEqual({
      width: 376,
      height: 300,
      radius: 32,
    });
  });
});

describe('use_app_store', () => {
  beforeEach(() => {
    use_app_store.setState({
      expanded: false,
      hidden: false,
      active_tab: default_tab_index,
      default_tab: default_tab_index,
      transitioning: false,
      standby_mode: false,
      large_standby: false,
      hide_inactive: false,
    });
  });

  it('steps between tabs without overflowing bounds', () => {
    const store = use_app_store.getState();
    store.step_tab(-5);
    expect(use_app_store.getState().active_tab).toBe(0);
    store.step_tab(2);
    expect(use_app_store.getState().active_tab).toBe(2);
    store.step_tab(20);
    expect(use_app_store.getState().active_tab).toBe(tabs.length - 1);
  });

  it('clears hidden state whenever island expands', () => {
    use_app_store.getState().set_hidden(true);
    use_app_store.getState().set_expanded(true);
    expect(use_app_store.getState().expanded).toBe(true);
    expect(use_app_store.getState().hidden).toBe(false);
  });
});

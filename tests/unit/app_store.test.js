import { beforeEach, describe, expect, it } from 'vitest';
import { default_tab_index, tabs } from '../../src/shared/constants.js';
import {
  clamp_tab,
  get_island_dims,
  use_app_store,
  wrap_tab,
} from '../../src/renderer/store/use_app_store.js';

describe('tab index helpers', () => {
  it('clamps out-of-range and invalid tab indices', () => {
    expect(clamp_tab(-3)).toBe(0);
    expect(clamp_tab(99)).toBe(tabs.length - 1);
    expect(clamp_tab(Number.NaN)).toBe(default_tab_index);
  });

  it('wraps tab indices seamlessly across ends', () => {
    expect(wrap_tab(-1)).toBe(tabs.length - 1);
    expect(wrap_tab(tabs.length)).toBe(0);
    expect(wrap_tab(-(tabs.length + 1))).toBe(tabs.length - 1);
    expect(wrap_tab(Number.NaN)).toBe(default_tab_index);
  });
});

describe('get_island_dims', () => {
  it('returns collapsed pill dimensions by default', () => {
    expect(
      get_island_dims({
        expanded: false,
        peeked: false,
        active_tab: 1,
        standby_mode: false,
        large_standby: false,
      }),
    ).toEqual({ width: 144, height: 36, radius: 18 });
  });

  it('stretches pill horizontally when peeked or in standby mode', () => {
    expect(
      get_island_dims({
        expanded: false,
        peeked: true,
        active_tab: 1,
        standby_mode: false,
        large_standby: false,
      }),
    ).toEqual({ width: 288, height: 36, radius: 18 });

    expect(
      get_island_dims({
        expanded: false,
        peeked: false,
        active_tab: 1,
        standby_mode: true,
        large_standby: true,
      }),
    ).toEqual({ width: 320, height: 46, radius: 23 });
  });

  it('returns dynamic heights for dashboard, tasks, and settings tabs', () => {
    const base = {
      expanded: true,
      peeked: false,
      standby_mode: false,
      large_standby: false,
    };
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
      width: 396,
      height: 268,
      radius: 32,
    });
    expect(get_island_dims({ ...base, active_tab: 8 })).toEqual({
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
      peeked: false,
      hidden: false,
      active_tab: default_tab_index,
      default_tab: default_tab_index,
      transitioning: false,
      standby_mode: false,
      large_standby: false,
      hide_inactive: false,
    });
  });

  it('wraps around when stepping past first or last tab', () => {
    const store = use_app_store.getState();
    store.set_tab(0);
    store.step_tab(-1);
    expect(use_app_store.getState().active_tab).toBe(tabs.length - 1);
    store.step_tab(1);
    expect(use_app_store.getState().active_tab).toBe(0);
  });

  it('manages collapsed, peeked, and expanded transitions cleanly', () => {
    const store = use_app_store.getState();
    store.set_hidden(true);
    store.set_peeked(true);
    expect(use_app_store.getState().peeked).toBe(true);
    expect(use_app_store.getState().hidden).toBe(false);

    store.set_expanded(true);
    expect(use_app_store.getState().expanded).toBe(true);
    expect(use_app_store.getState().peeked).toBe(false);
  });
});

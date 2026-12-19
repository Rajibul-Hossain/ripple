import { create } from 'zustand';
import { default_tab_index, tabs } from '../../shared/constants.js';

const tab_heights = {
  media: 176,
  dashboard: 176,
  launchers: 176,
  search: 176,
  ai: 560,
  clipboard: 176,
  tasks: 236,
  shelf: 268,
  settings: 300,
};

const tab_widths = {
  ai: 400,
  shelf: 396,
};

export function clamp_tab(index) {
  if (!Number.isInteger(index)) return default_tab_index;
  return Math.max(0, Math.min(tabs.length - 1, index));
}

export function wrap_tab(index) {
  if (!Number.isInteger(index)) return default_tab_index;
  const total = tabs.length;
  return ((index % total) + total) % total;
}

export function get_island_dims({
  expanded,
  peeked,
  active_tab,
  standby_mode,
  large_standby,
}) {
  if (expanded) {
    const tab = tabs[clamp_tab(active_tab)];
    return {
      width: tab_widths[tab.id] ?? 376,
      height: tab_heights[tab.id] ?? 176,
      radius: 32,
    };
  }

  if (standby_mode && large_standby) {
    return { width: 320, height: 46, radius: 23 };
  }

  if (standby_mode || peeked) {
    return { width: 288, height: 36, radius: 18 };
  }

  return { width: 144, height: 36, radius: 18 };
}

export const use_app_store = create((set, get) => ({
  expanded: false,
  peeked: false,
  hidden: false,
  active_tab: default_tab_index,
  default_tab: default_tab_index,
  transitioning: false,
  standby_mode: false,
  large_standby: false,
  hide_inactive: false,

  set_expanded: (expanded) =>
    set((state) => ({
      expanded: Boolean(expanded),
      peeked: expanded ? false : state.peeked,
      hidden: expanded ? false : state.hidden,
    })),

  set_peeked: (peeked) =>
    set((state) => ({
      peeked: state.expanded ? false : Boolean(peeked),
      hidden: peeked ? false : state.hidden,
    })),

  set_hidden: (hidden) =>
    set((state) => ({
      hidden: state.expanded ? false : Boolean(hidden),
      peeked: hidden ? false : state.peeked,
    })),

  set_tab: (index) => {
    const next = clamp_tab(index);
    if (next === get().active_tab) return;
    set({ active_tab: next });
  },

  step_tab: (delta) => {
    if (!Number.isInteger(delta) || delta === 0) return;
    const next = wrap_tab(get().active_tab + delta);
    set({ active_tab: next });
  },

  set_transitioning: (transitioning) =>
    set({ transitioning: Boolean(transitioning) }),

  set_default_tab: (index) => {
    const next = clamp_tab(index);
    set({ default_tab: next, active_tab: next });
  },

  set_standby_flags: ({ standby_mode, large_standby, hide_inactive }) =>
    set((state) => ({
      standby_mode: standby_mode ?? state.standby_mode,
      large_standby: large_standby ?? state.large_standby,
      hide_inactive: hide_inactive ?? state.hide_inactive,
    })),

  reset_to_default_tab: () =>
    set((state) => ({ active_tab: state.default_tab })),
}));

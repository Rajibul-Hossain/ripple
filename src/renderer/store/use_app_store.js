import { create } from 'zustand';
import { default_tab_index, tabs } from '../../shared/constants.js';
import { default_tab_order } from '../../shared/defaults.js';
import {
  resolve_visible_tabs,
  sanitize_hidden_tabs,
  sanitize_tab_order,
} from '../../shared/validators.js';

const tab_heights = {
  media: 176,
  dashboard: 176,
  timer: 236,
  launchers: 176,
  search: 176,
  ai: 560,
  clipboard: 176,
  tasks: 236,
  shelf: 268,
  settings: 300,
  vision: 560,
};

const tab_widths = {
  timer: 392,
  ai: 400,
  shelf: 396,
  vision: 400,
};

const dock_extra_height = 36;
const max_expanded_height = 560;

export function clamp_tab(index, list = tabs) {
  const max = Math.max(0, list.length - 1);
  if (!Number.isInteger(index)) return Math.min(default_tab_index, max);
  return Math.max(0, Math.min(max, index));
}

export function wrap_tab(index, list = tabs) {
  const total = list.length;
  if (total <= 0) return 0;
  if (!Number.isInteger(index)) return Math.min(default_tab_index, total - 1);
  return ((index % total) + total) % total;
}

export function get_island_dims({
  expanded,
  peeked,
  active_tab,
  standby_mode,
  large_standby,
  visible_tabs = tabs,
  show_tab_dock = false,
}) {
  if (expanded) {
    const list =
      Array.isArray(visible_tabs) && visible_tabs.length > 0
        ? visible_tabs
        : tabs;
    const tab = list[clamp_tab(active_tab, list)] ?? tabs[default_tab_index];
    const base_h = tab_heights[tab.id] ?? 176;
    const add_dock = show_tab_dock && list.length > 1;
    const height = add_dock
      ? base_h >= 520
        ? max_expanded_height
        : Math.min(max_expanded_height, base_h + dock_extra_height)
      : base_h;

    return {
      width: tab_widths[tab.id] ?? 376,
      height,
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
  tab_order: [...default_tab_order],
  hidden_tabs: [],
  show_tab_dock: true,
  transient_tab_id: null,
  visible_tabs: tabs,
  transitioning: false,
  standby_mode: false,
  large_standby: false,
  hide_inactive: false,

  set_expanded: (expanded) =>
    set((state) => {
      const next_expanded = Boolean(expanded);
      if (!next_expanded && state.transient_tab_id) {
        const clean_visible = resolve_visible_tabs(
          state.tab_order,
          state.hidden_tabs,
          null,
        );
        const current_id = state.visible_tabs[state.active_tab]?.id;
        const kept_idx = clean_visible.findIndex((t) => t.id === current_id);
        return {
          expanded: false,
          peeked: state.peeked,
          hidden: state.hidden,
          transient_tab_id: null,
          visible_tabs: clean_visible,
          active_tab:
            kept_idx >= 0
              ? kept_idx
              : clamp_tab(state.default_tab, clean_visible),
        };
      }

      return {
        expanded: next_expanded,
        peeked: next_expanded ? false : state.peeked,
        hidden: next_expanded ? false : state.hidden,
      };
    }),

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
    const list = get().visible_tabs;
    const next = clamp_tab(index, list);
    if (next === get().active_tab) return;
    set({ active_tab: next });
  },

  set_tab_by_id: (tab_id) => {
    if (typeof tab_id !== 'string' || !tab_id) return;
    const state = get();
    const existing_idx = state.visible_tabs.findIndex((t) => t.id === tab_id);
    if (existing_idx >= 0) {
      if (existing_idx !== state.active_tab) {
        set({ active_tab: existing_idx });
      }
      return;
    }

    if (!tabs.some((t) => t.id === tab_id)) return;

    const next_visible = resolve_visible_tabs(
      state.tab_order,
      state.hidden_tabs,
      tab_id,
    );
    const next_idx = next_visible.findIndex((t) => t.id === tab_id);
    if (next_idx >= 0) {
      set({
        transient_tab_id: tab_id,
        visible_tabs: next_visible,
        active_tab: next_idx,
      });
    }
  },

  step_tab: (delta) => {
    if (!Number.isInteger(delta) || delta === 0) return;
    const list = get().visible_tabs;
    if (list.length <= 1) return;
    const next = wrap_tab(get().active_tab + delta, list);
    set({ active_tab: next });
  },

  set_transitioning: (transitioning) =>
    set({ transitioning: Boolean(transitioning) }),

  set_default_tab: (index) => {
    const list = get().visible_tabs;
    const next = clamp_tab(index, list);
    set({ default_tab: next, active_tab: next });
  },

  set_tab_layout: ({
    tab_order,
    hidden_tabs,
    show_tab_dock,
    canonical_default_tab,
    jump_to_default = false,
  }) =>
    set((state) => {
      const next_order = sanitize_tab_order(tab_order ?? state.tab_order);
      const next_hidden = sanitize_hidden_tabs(
        hidden_tabs ?? state.hidden_tabs,
      );
      const next_dock =
        typeof show_tab_dock === 'boolean'
          ? show_tab_dock
          : state.show_tab_dock;

      const current_id = state.visible_tabs[state.active_tab]?.id;
      const next_transient =
        state.transient_tab_id && next_hidden.includes(state.transient_tab_id)
          ? state.transient_tab_id
          : null;

      const next_visible = resolve_visible_tabs(
        next_order,
        next_hidden,
        next_transient,
      );

      let next_default = clamp_tab(state.default_tab, next_visible);
      if (Number.isInteger(canonical_default_tab)) {
        const def_id = tabs[clamp_tab(canonical_default_tab, tabs)]?.id;
        const found_def = next_visible.findIndex((t) => t.id === def_id);
        next_default = found_def >= 0 ? found_def : 0;
      }

      let next_active = next_default;
      if (!jump_to_default) {
        const kept_idx = next_visible.findIndex((t) => t.id === current_id);
        next_active =
          kept_idx >= 0 ? kept_idx : clamp_tab(state.active_tab, next_visible);
      }

      return {
        tab_order: next_order,
        hidden_tabs: next_hidden,
        show_tab_dock: next_dock,
        transient_tab_id: next_transient,
        visible_tabs: next_visible,
        default_tab: next_default,
        active_tab: next_active,
      };
    }),

  set_standby_flags: ({ standby_mode, large_standby, hide_inactive }) =>
    set((state) => ({
      standby_mode: standby_mode ?? state.standby_mode,
      large_standby: large_standby ?? state.large_standby,
      hide_inactive: hide_inactive ?? state.hide_inactive,
    })),

  reset_to_default_tab: () =>
    set((state) => ({
      active_tab: clamp_tab(state.default_tab, state.visible_tabs),
    })),
}));

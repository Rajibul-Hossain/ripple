import { create } from 'zustand';
import { default_settings } from '../../shared/defaults.js';
import { sanitize_settings } from '../../shared/validators.js';
import { use_app_store } from './use_app_store.js';

function resolve_api(api) {
  return api ?? globalThis.window?.ripple ?? null;
}

function sync_shell_flags(settings, jump_to_default = false) {
  const app = use_app_store.getState();
  app.set_standby_flags({
    standby_mode: settings.standby_mode,
    large_standby: settings.large_standby,
    hide_inactive: settings.hide_inactive,
  });

  app.set_tab_layout({
    tab_order: settings.tab_order,
    hidden_tabs: settings.hidden_tabs,
    show_tab_dock: settings.show_tab_dock,
    canonical_default_tab: settings.default_tab,
    jump_to_default,
  });
}

export const use_settings_store = create((set, get) => ({
  settings: { ...default_settings },
  loaded: false,
  saving: false,
  error: '',

  load_settings: async (api) => {
    const bridge = resolve_api(api);
    if (!bridge?.get_settings) {
      sync_shell_flags(default_settings, true);
      set({ settings: { ...default_settings }, loaded: true, error: '' });
      return { ...default_settings };
    }

    try {
      const raw = await bridge.get_settings();
      const clean = sanitize_settings(raw, default_settings);

      sync_shell_flags(clean, true);
      set({
        settings: clean,
        loaded: true,
        error: '',
      });
      return clean;
    } catch (err) {
      set({ loaded: true, error: err?.message || 'Failed to load settings' });
      return get().settings;
    }
  },

  update_setting: async (patch, api) => {
    const prev = get().settings;
    const optimistic = sanitize_settings(patch, prev);
    sync_shell_flags(optimistic, false);
    set({ settings: optimistic, saving: true, error: '' });

    const bridge = resolve_api(api);
    if (!bridge?.update_settings) {
      set({ saving: false });
      return optimistic;
    }

    try {
      const saved_raw = await bridge.update_settings(patch);
      const saved = sanitize_settings(saved_raw, optimistic);
      sync_shell_flags(saved, false);

      set({ settings: saved, saving: false, error: '' });
      return saved;
    } catch (err) {
      sync_shell_flags(prev, false);
      set({
        settings: prev,
        saving: false,
        error: err?.message || 'Failed to save settings',
      });
      return prev;
    }
  },

  reset_settings: async (api) => {
    const bridge = resolve_api(api);
    set({ saving: true, error: '' });

    try {
      const raw = bridge?.reset_settings
        ? await bridge.reset_settings()
        : { ...default_settings };
      const clean = sanitize_settings(raw, default_settings);

      sync_shell_flags(clean, false);
      set({
        settings: clean,
        saving: false,
        error: '',
      });
      return clean;
    } catch (err) {
      set({ saving: false, error: err?.message || 'Failed to reset settings' });
      return get().settings;
    }
  },
}));

import { create } from 'zustand';
import { default_settings } from '../../shared/defaults.js';
import { sanitize_settings } from '../../shared/validators.js';
import { clamp_tab, use_app_store } from './use_app_store.js';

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

  if (jump_to_default) {
    app.set_default_tab(settings.default_tab);
  } else {
    use_app_store.setState({ default_tab: clamp_tab(settings.default_tab) });
  }
}

export const use_settings_store = create((set, get) => ({
  settings: { ...default_settings },
  loaded: false,
  api_key_hint: '',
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
      const hint = bridge.get_api_key_hint
        ? await bridge.get_api_key_hint(clean.ai_provider)
        : '';

      sync_shell_flags(clean, true);
      set({
        settings: clean,
        api_key_hint: typeof hint === 'string' ? hint : '',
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

      let hint = get().api_key_hint;
      if (saved.ai_provider !== prev.ai_provider && bridge.get_api_key_hint) {
        hint = (await bridge.get_api_key_hint(saved.ai_provider)) || '';
      }

      set({ settings: saved, api_key_hint: hint, saving: false, error: '' });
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
      const hint = bridge?.get_api_key_hint
        ? await bridge.get_api_key_hint(clean.ai_provider)
        : '';

      sync_shell_flags(clean, false);
      set({
        settings: clean,
        api_key_hint: typeof hint === 'string' ? hint : '',
        saving: false,
        error: '',
      });
      return clean;
    } catch (err) {
      set({ saving: false, error: err?.message || 'Failed to reset settings' });
      return get().settings;
    }
  },

  save_api_key: async (raw_key, api) => {
    const bridge = resolve_api(api);
    const provider = get().settings.ai_provider;

    if (!bridge?.set_api_key) {
      return { ok: false, hint: '', error: 'IPC bridge unavailable' };
    }

    set({ saving: true, error: '' });
    try {
      const res = await bridge.set_api_key(provider, raw_key);
      if (!res?.ok) {
        const msg = res?.error || 'Failed to save API key';
        set({ saving: false, error: msg });
        return { ok: false, hint: get().api_key_hint, error: msg };
      }
      set({ api_key_hint: res.hint || '', saving: false, error: '' });
      return res;
    } catch (err) {
      const msg = err?.message || 'Failed to save API key';
      set({ saving: false, error: msg });
      return { ok: false, hint: get().api_key_hint, error: msg };
    }
  },
}));

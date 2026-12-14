import { beforeEach, describe, expect, it, vi } from 'vitest';
import { default_tab_index } from '../../src/shared/constants.js';
import { default_settings } from '../../src/shared/defaults.js';
import { use_app_store } from '../../src/renderer/store/use_app_store.js';
import { use_settings_store } from '../../src/renderer/store/use_settings_store.js';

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

  use_settings_store.setState({
    settings: { ...default_settings },
    loaded: false,
    api_key_hint: '',
    saving: false,
    error: '',
  });
});

describe('use_settings_store', () => {
  it('hydrates settings, syncs app shell flags, and loads key hint on startup', async () => {
    const api = {
      get_settings: vi.fn().mockResolvedValue({
        ...default_settings,
        default_tab: 3,
        standby_mode: true,
        large_standby: true,
        theme: 'win95',
      }),
      get_api_key_hint: vi.fn().mockResolvedValue('gsk_••••9876'),
    };

    await use_settings_store.getState().load_settings(api);

    expect(use_settings_store.getState().loaded).toBe(true);
    expect(use_settings_store.getState().settings.theme).toBe('win95');
    expect(use_settings_store.getState().api_key_hint).toBe('gsk_••••9876');
    expect(use_app_store.getState().active_tab).toBe(3);
    expect(use_app_store.getState().standby_mode).toBe(true);
    expect(use_app_store.getState().large_standby).toBe(true);
  });

  it('updates default_tab without kicking user out of the Settings tab', async () => {
    use_app_store.getState().set_tab(7);

    const api = {
      update_settings: vi.fn().mockResolvedValue({
        ...default_settings,
        default_tab: 4,
      }),
      get_api_key_hint: vi.fn().mockResolvedValue(''),
    };

    await use_settings_store.getState().update_setting({ default_tab: 4 }, api);

    expect(use_app_store.getState().default_tab).toBe(4);
    expect(use_app_store.getState().active_tab).toBe(7);
  });

  it('refreshes API key hint when switching AI providers', async () => {
    const api = {
      update_settings: vi.fn().mockResolvedValue({
        ...default_settings,
        ai_provider: 'openai',
      }),
      get_api_key_hint: vi.fn().mockResolvedValue('sk-p••••1234'),
    };

    await use_settings_store
      .getState()
      .update_setting({ ai_provider: 'openai' }, api);

    expect(api.get_api_key_hint).toHaveBeenCalledWith('openai');
    expect(use_settings_store.getState().api_key_hint).toBe('sk-p••••1234');
  });

  it('rolls back settings and records error when IPC save fails', async () => {
    const api = {
      update_settings: vi.fn().mockRejectedValue(new Error('Disk full')),
    };

    await use_settings_store
      .getState()
      .update_setting({ theme: 'sleek_black' }, api);

    expect(use_settings_store.getState().settings.theme).toBe('default');
    expect(use_settings_store.getState().error).toBe('Disk full');
  });

  it('saves and masks API keys via IPC and handles rejection envelopes', async () => {
    const api = {
      set_api_key: vi
        .fn()
        .mockResolvedValueOnce({ ok: true, hint: 'gsk_••••4321', error: '' })
        .mockResolvedValueOnce({
          ok: false,
          hint: '',
          error: 'Encryption unavailable',
        }),
    };

    const ok_res = await use_settings_store
      .getState()
      .save_api_key('gsk_test4321', api);
    expect(ok_res.ok).toBe(true);
    expect(use_settings_store.getState().api_key_hint).toBe('gsk_••••4321');

    const fail_res = await use_settings_store
      .getState()
      .save_api_key('bad', api);
    expect(fail_res.ok).toBe(false);
    expect(use_settings_store.getState().error).toBe('Encryption unavailable');
    expect(use_settings_store.getState().api_key_hint).toBe('gsk_••••4321');
  });
});

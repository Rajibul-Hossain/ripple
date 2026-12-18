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
    saving: false,
    error: '',
  });
});

describe('use_settings_store', () => {
  it('hydrates settings and syncs app shell flags on startup', async () => {
    const api = {
      get_settings: vi.fn().mockResolvedValue({
        ...default_settings,
        default_tab: 3,
        standby_mode: true,
        large_standby: true,
        theme: 'win95',
      }),
    };

    await use_settings_store.getState().load_settings(api);

    expect(use_settings_store.getState().loaded).toBe(true);
    expect(use_settings_store.getState().settings.theme).toBe('win95');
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
    };

    await use_settings_store.getState().update_setting({ default_tab: 4 }, api);

    expect(use_app_store.getState().default_tab).toBe(4);
    expect(use_app_store.getState().active_tab).toBe(7);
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

  it('resets settings to defaults and syncs shell flags', async () => {
    use_settings_store.setState({
      settings: { ...default_settings, theme: 'win95', standby_mode: true },
      loaded: true,
    });

    const api = {
      reset_settings: vi.fn().mockResolvedValue({ ...default_settings }),
    };

    await use_settings_store.getState().reset_settings(api);

    expect(use_settings_store.getState().settings).toEqual(default_settings);
    expect(use_app_store.getState().standby_mode).toBe(false);
    expect(use_settings_store.getState().error).toBe('');
  });
});

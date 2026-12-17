import { describe, expect, it, vi } from 'vitest';
import {
  build_update_feed_url,
  create_updater_svc,
} from '../../src/main/services/updater_svc.js';

describe('updater_svc', () => {
  it('builds the update.electronjs.org feed URL', () => {
    const url = build_update_feed_url({
      repo: 'Rajibul-Hossain/ripple',
      platform: 'win32',
      arch: 'x64',
      version: '1.1.0',
    });
    expect(url).toBe(
      'https://update.electronjs.org/Rajibul-Hossain/ripple/win32-x64/1.1.0',
    );
  });

  it('does not start in dev mode and notifies user on manual check', () => {
    const show_box = vi.fn();
    const svc = create_updater_svc({
      auto_updater: {
        setFeedURL: vi.fn(),
        on: vi.fn(),
        checkForUpdates: vi.fn(),
      },
      dialog_api: { showMessageBox: show_box },
      app_api: { isPackaged: false, getVersion: () => '1.1.0' },
      platform: 'win32',
    });

    expect(svc.start()).toBe(false);
    expect(svc.check_for_updates()).toBe(false);
    expect(show_box).toHaveBeenCalledTimes(1);
  });

  it('triggers before-quit callback before quitAndInstall on update-downloaded', async () => {
    const listeners = {};
    const quit_and_install = vi.fn();
    const on_before_quit = vi.fn();

    const svc = create_updater_svc({
      auto_updater: {
        setFeedURL: vi.fn(),
        on: (evt, fn) => {
          listeners[evt] = fn;
        },
        checkForUpdates: vi.fn(),
        quitAndInstall: quit_and_install,
      },
      dialog_api: {
        showMessageBox: () => Promise.resolve({ response: 0 }),
      },
      app_api: { isPackaged: true, getVersion: () => '1.1.0' },
      platform: 'win32',
      arch: 'x64',
      on_before_quit_for_update: on_before_quit,
    });

    expect(svc.start()).toBe(true);
    listeners['update-downloaded']({}, 'v1.2.0 notes', 'v1.2.0');
    await Promise.resolve();

    expect(on_before_quit).toHaveBeenCalledTimes(1);
    expect(quit_and_install).toHaveBeenCalledTimes(1);
    svc.dispose();
  });
});

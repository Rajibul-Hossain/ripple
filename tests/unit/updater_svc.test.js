import { EventEmitter } from 'node:events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  build_update_feed_url,
  create_updater_svc,
} from '../../src/main/services/updater_svc.js';

function create_fake_updater() {
  const emitter = new EventEmitter();
  emitter.setFeedURL = vi.fn();
  emitter.checkForUpdates = vi.fn();
  emitter.quitAndInstall = vi.fn();
  return emitter;
}

function create_fake_app({ version = '1.2.1', packaged = true } = {}) {
  return {
    isPackaged: packaged,
    getVersion: () => version,
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('updater_svc', () => {
  it('builds the update.electronjs.org feed URL', () => {
    expect(
      build_update_feed_url({
        platform: 'win32',
        arch: 'x64',
        version: '1.2.1',
      }),
    ).toBe(
      'https://update.electronjs.org/Rajibul-Hossain/ripple/win32-x64/1.2.1',
    );

    expect(
      build_update_feed_url({
        repo: 'acme/app',
        platform: 'darwin',
        arch: 'arm64',
        version: '2.0.0',
      }),
    ).toBe('https://update.electronjs.org/acme/app/darwin-arm64/2.0.0');
  });

  it('stays unsupported in dev builds and only shows dialog for tray checks', () => {
    const auto_updater = create_fake_updater();
    const dialog_api = { showMessageBox: vi.fn() };
    const svc = create_updater_svc({
      auto_updater,
      dialog_api,
      app_api: create_fake_app({ packaged: false }),
      platform: 'win32',
    });

    expect(svc.get_state().status).toBe('unsupported');
    expect(svc.start()).toBe(false);
    expect(auto_updater.setFeedURL).not.toHaveBeenCalled();

    expect(svc.check_for_updates({ source: 'settings' })).toBe(false);
    expect(dialog_api.showMessageBox).not.toHaveBeenCalled();

    expect(svc.check_for_updates({ source: 'tray' })).toBe(false);
    expect(dialog_api.showMessageBox).toHaveBeenCalledTimes(1);
  });

  it('configures feed URL and polls at 12s then every 10 minutes', () => {
    vi.useFakeTimers();
    const auto_updater = create_fake_updater();
    const svc = create_updater_svc({
      auto_updater,
      app_api: create_fake_app({ version: '1.2.1' }),
      platform: 'win32',
      arch: 'x64',
      argv: ['ripple.exe'],
    });

    expect(svc.start()).toBe(true);
    expect(svc.start()).toBe(false);
    expect(auto_updater.setFeedURL).toHaveBeenCalledWith({
      url: 'https://update.electronjs.org/Rajibul-Hossain/ripple/win32-x64/1.2.1',
      headers: {
        'User-Agent': 'Rajibul-Hossain/ripple/1.2.1 (win32: x64)',
      },
    });

    vi.advanceTimersByTime(11_999);
    expect(auto_updater.checkForUpdates).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(auto_updater.checkForUpdates).toHaveBeenCalledTimes(1);

    auto_updater.emit('update-not-available');
    vi.advanceTimersByTime(10 * 60 * 1000);
    expect(auto_updater.checkForUpdates).toHaveBeenCalledTimes(2);

    svc.dispose();
    auto_updater.emit('update-not-available');
    vi.advanceTimersByTime(20 * 60 * 1000);
    expect(auto_updater.checkForUpdates).toHaveBeenCalledTimes(2);
  });

  it('delays initial check to 60s on --squirrel-firstrun', () => {
    vi.useFakeTimers();
    const auto_updater = create_fake_updater();
    const svc = create_updater_svc({
      auto_updater,
      app_api: create_fake_app(),
      platform: 'win32',
      arch: 'x64',
      argv: ['ripple.exe', '--squirrel-firstrun'],
    });

    svc.start();
    vi.advanceTimersByTime(59_999);
    expect(auto_updater.checkForUpdates).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(auto_updater.checkForUpdates).toHaveBeenCalledTimes(1);
    svc.dispose();
  });

  it('tracks downloading -> ready state, blocks re-checks, and installs on demand', () => {
    vi.useFakeTimers();
    const auto_updater = create_fake_updater();
    const on_state = vi.fn();
    const on_before_quit = vi.fn();

    const svc = create_updater_svc({
      auto_updater,
      app_api: create_fake_app({ version: '1.2.1' }),
      platform: 'win32',
      arch: 'x64',
      on_state,
      on_before_quit_for_update: on_before_quit,
    });

    svc.start();
    expect(svc.install_update()).toBe(false);

    expect(svc.check_for_updates({ source: 'settings' })).toBe(true);
    expect(svc.check_for_updates({ source: 'settings' })).toBe(false);
    expect(svc.get_state().status).toBe('checking');

    auto_updater.emit('update-available');
    expect(svc.get_state().status).toBe('downloading');
    expect(svc.check_for_updates({ source: 'tray' })).toBe(false);

    auto_updater.emit('update-downloaded', {}, 'notes', '  v1.2.2  ');
    expect(svc.get_state()).toEqual({
      status: 'ready',
      current_version: '1.2.1',
      release_name: 'v1.2.2',
      error: '',
    });
    expect(svc.check_for_updates({ source: 'settings' })).toBe(false);

    expect(svc.install_update()).toBe(true);
    expect(on_before_quit).toHaveBeenCalledTimes(1);
    expect(auto_updater.quitAndInstall).toHaveBeenCalledTimes(1);
    expect(on_state).toHaveBeenLastCalledWith({
      status: 'ready',
      current_version: '1.2.1',
      release_name: 'v1.2.2',
      error: '',
    });
  });

  it('falls back to "New version" when release name is empty or too long', () => {
    const auto_updater = create_fake_updater();
    const svc = create_updater_svc({
      auto_updater,
      app_api: create_fake_app(),
      platform: 'win32',
    });

    svc.start();
    auto_updater.emit('update-downloaded', {}, '', 'x'.repeat(40));
    expect(svc.get_state().release_name).toBe('New version');
    svc.dispose();
  });

  it('shows up-to-date and error dialogs only for tray-triggered checks', () => {
    const auto_updater = create_fake_updater();
    const dialog_api = { showMessageBox: vi.fn() };
    const svc = create_updater_svc({
      auto_updater,
      dialog_api,
      app_api: create_fake_app({ version: '1.2.1' }),
      platform: 'win32',
    });

    svc.start();

    svc.check_for_updates({ source: 'settings' });
    auto_updater.emit('update-not-available');
    expect(svc.get_state().status).toBe('up_to_date');
    expect(dialog_api.showMessageBox).not.toHaveBeenCalled();

    svc.check_for_updates({ source: 'tray' });
    auto_updater.emit('update-not-available');
    expect(dialog_api.showMessageBox).toHaveBeenCalledTimes(1);

    svc.check_for_updates({ source: 'settings' });
    auto_updater.emit('error', new Error('network down'));
    expect(svc.get_state()).toMatchObject({
      status: 'error',
      error: 'network down',
    });
    expect(dialog_api.showMessageBox).toHaveBeenCalledTimes(1);

    svc.check_for_updates({ source: 'tray' });
    auto_updater.emit('error', new Error('timeout'));
    expect(dialog_api.showMessageBox).toHaveBeenCalledTimes(2);
    svc.dispose();
  });

  it('handles synchronous checkForUpdates throws and before-quit-for-update hook', () => {
    const auto_updater = create_fake_updater();
    auto_updater.checkForUpdates.mockImplementation(() => {
      throw new Error('feed failure');
    });
    const dialog_api = { showMessageBox: vi.fn() };
    const on_before_quit = vi.fn();

    const svc = create_updater_svc({
      auto_updater,
      dialog_api,
      app_api: create_fake_app(),
      platform: 'win32',
      on_before_quit_for_update: on_before_quit,
    });

    svc.start();
    expect(svc.check_for_updates({ source: 'tray' })).toBe(false);
    expect(svc.get_state()).toMatchObject({
      status: 'error',
      error: 'feed failure',
    });
    expect(dialog_api.showMessageBox).toHaveBeenCalledTimes(1);

    auto_updater.emit('before-quit-for-update');
    expect(on_before_quit).toHaveBeenCalledTimes(1);
    svc.dispose();
  });
});

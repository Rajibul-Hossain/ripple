import { describe, expect, it, vi } from 'vitest';
import {
  build_login_item_settings,
  create_startup_svc,
} from '../../src/main/services/startup_svc.js';

describe('startup_svc', () => {
  it('skips login item registration in unpackaged dev runs', () => {
    const opts = build_login_item_settings({
      enabled: true,
      platform: 'win32',
      is_packaged: false,
      exec_path: 'C:\\repo\\node_modules\\electron\\dist\\electron.exe',
    });
    expect(opts).toBeNull();
  });

  it('prefers the Squirrel root execution stub when present on Windows', () => {
    const opts = build_login_item_settings({
      enabled: true,
      platform: 'win32',
      is_packaged: true,
      exec_path: 'C:\\Users\\HP\\AppData\\Local\\ripple\\app-1.2.1\\ripple.exe',
      exists_sync: (p) => /ripple[\\/]ripple\.exe$/i.test(p),
    });
    expect(opts).toEqual({
      openAtLogin: true,
      enabled: true,
      path: expect.stringMatching(/ripple[\\/]ripple\.exe$/i),
      args: [],
    });
  });

  it('falls back to Squirrel Update.exe when root stub is absent', () => {
    const opts = build_login_item_settings({
      enabled: true,
      platform: 'win32',
      is_packaged: true,
      exec_path: 'C:\\Users\\HP\\AppData\\Local\\ripple\\app-1.2.1\\ripple.exe',
      exists_sync: (p) => /Update\.exe$/i.test(p),
    });
    expect(opts).toEqual({
      openAtLogin: true,
      enabled: true,
      path: expect.stringMatching(/Update\.exe$/),
      args: ['--processStart', 'ripple.exe'],
    });
  });

  it('applies login item settings via Electron app API', () => {
    const set_login = vi.fn();
    const svc = create_startup_svc({
      app_api: { isPackaged: true, setLoginItemSettings: set_login },
      platform: 'win32',
      exec_path: 'C:\\Apps\\ripple\\app-1.2.1\\ripple.exe',
      exists_sync: () => false,
    });

    const res = svc.apply(true);
    expect(res.applied).toBe(true);
    expect(set_login).toHaveBeenCalledWith({
      openAtLogin: true,
      enabled: true,
      path: 'C:\\Apps\\ripple\\app-1.2.1\\ripple.exe',
      args: [],
    });
  });
});

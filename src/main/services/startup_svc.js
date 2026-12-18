import fs from 'node:fs';
import path from 'node:path';

export function build_login_item_settings({
  enabled,
  platform = process.platform,
  is_packaged = false,
  exec_path = process.execPath,
  exists_sync = fs.existsSync,
} = {}) {
  if (!is_packaged) {
    return null;
  }

  const open_at_login = Boolean(enabled);

  if (platform === 'win32') {
    const app_dir = path.dirname(exec_path);
    const exe_name = path.basename(exec_path);
    const root_stub = path.resolve(app_dir, '..', exe_name);
    const update_exe = path.resolve(app_dir, '..', 'Update.exe');

    if (exists_sync(root_stub)) {
      return {
        openAtLogin: open_at_login,
        enabled: open_at_login,
        path: root_stub,
        args: [],
      };
    }

    if (exists_sync(update_exe)) {
      return {
        openAtLogin: open_at_login,
        enabled: open_at_login,
        path: update_exe,
        args: ['--processStart', exe_name],
      };
    }

    return {
      openAtLogin: open_at_login,
      enabled: open_at_login,
      path: exec_path,
      args: [],
    };
  }

  if (platform === 'darwin') {
    return { openAtLogin: open_at_login };
  }

  return null;
}

export function create_startup_svc({
  app_api,
  platform = process.platform,
  is_packaged = Boolean(app_api?.isPackaged),
  exec_path = process.execPath,
  exists_sync = fs.existsSync,
} = {}) {
  function apply(enabled) {
    const opts = build_login_item_settings({
      enabled,
      platform,
      is_packaged,
      exec_path,
      exists_sync,
    });

    if (!opts || typeof app_api?.setLoginItemSettings !== 'function') {
      return { applied: false, opts };
    }

    try {
      app_api.setLoginItemSettings(opts);
      return { applied: true, opts };
    } catch {
      return { applied: false, opts };
    }
  }

  return { apply };
}

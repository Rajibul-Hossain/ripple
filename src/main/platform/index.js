import path from 'node:path';
import { create_win_media, empty_media } from './win32/media.js';

export function resolve_win_media_script({ is_packaged, resources_path, cwd }) {
  if (is_packaged && resources_path) {
    return path.join(resources_path, 'win_media.ps1');
  }
  return path.join(cwd, 'scripts', 'win_media.ps1');
}

export function create_noop_media() {
  return {
    get_state: () => Promise.resolve({ ...empty_media }),
    control: () => Promise.resolve({ ...empty_media }),
    dispose: () => {},
  };
}

export function create_platform_media({
  platform = process.platform,
  helper_client = null,
  is_packaged = false,
  resources_path = process.resourcesPath,
  cwd = process.cwd(),
} = {}) {
  if (platform === 'win32') {
    if (helper_client) {
      return create_win_media({ helper_client });
    }
    const script_path = resolve_win_media_script({
      is_packaged,
      resources_path,
      cwd,
    });
    return create_win_media({ script_path });
  }
  return create_noop_media();
}

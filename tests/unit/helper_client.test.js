import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import {
  create_win_helper_client,
  resolve_win_helper_exe,
} from '../../src/main/platform/win32/helper_client.js';
import { create_fullscreen_svc } from '../../src/main/services/fullscreen_svc.js';
import { create_win_media } from '../../src/main/platform/win32/media.js';

function create_fake_child() {
  const child = new EventEmitter();
  child.killed = false;
  child.stdout = new EventEmitter();
  child.stdout.setEncoding = vi.fn();
  child.stdin = {
    writable: true,
    writes: [],
    write: vi.fn((chunk) => {
      child.stdin.writes.push(chunk);
      return true;
    }),
    end: vi.fn(),
  };
  child.kill = vi.fn(() => {
    child.killed = true;
  });
  return child;
}

describe('helper_client', () => {
  it('resolves packaged vs dev helper executable paths', () => {
    expect(
      resolve_win_helper_exe({
        is_packaged: true,
        resources_path: 'C:\\app\\resources',
      }),
    ).toMatch(/resources[\\/]ripple_helper\.exe$/);

    expect(
      resolve_win_helper_exe({
        is_packaged: false,
        cwd: 'C:\\repo',
      }),
    ).toMatch(/build[\\/]win32[\\/]ripple_helper\.exe$/);
  });

  it('multiplexes media requests and fullscreen events over one process', async () => {
    const child = create_fake_child();
    const spawn_fn = vi.fn(() => child);
    const client = create_win_helper_client({
      exe_path: 'C:\\repo\\build\\win32\\ripple_helper.exe',
      spawn_fn,
      exists_sync: () => true,
    });

    const on_fs = vi.fn();
    const fs_svc = create_fullscreen_svc({
      platform: 'win32',
      helper_client: client,
      pid: 4242,
      get_hwnd: () => '98765',
      on_change: on_fs,
    });

    const media_svc = create_win_media({
      helper_client: client,
      fetch_fn: null,
    });

    expect(fs_svc.set_enabled(true)).toBe(true);
    expect(spawn_fn).toHaveBeenCalledTimes(1);
    expect(child.stdin.writes).toEqual(['fs:on 4242 98765\n']);

    child.stdout.emit('data', '{"type":"fullscreen","value":true}\n');
    expect(on_fs).toHaveBeenLastCalledWith(true);

    const media_promise = media_svc.get_state();
    await Promise.resolve();
    expect(spawn_fn).toHaveBeenCalledTimes(1);
    expect(child.stdin.writes).toEqual(['fs:on 4242 98765\n', 'media:state\n']);

    child.stdout.emit(
      'data',
      '{"type":"media","active":true,"playing":true,"title":"Photograph","artist":"Ed Sheeran","album":"x","app":"Spotify.exe","art":""}\n',
    );

    const state = await media_promise;
    expect(state).toMatchObject({
      active: true,
      playing: true,
      title: 'Photograph',
      artist: 'Ed Sheeran',
    });

    fs_svc.set_enabled(false);
    expect(child.stdin.writes).toContain('fs:off\n');
    expect(on_fs).toHaveBeenLastCalledWith(false);

    client.dispose();
    expect(child.stdin.writes).toContain('quit\n');
    expect(child.kill).toHaveBeenCalledTimes(1);
  });
});

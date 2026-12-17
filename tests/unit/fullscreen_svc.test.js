import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import {
  create_fullscreen_svc,
  read_native_hwnd,
  resolve_fullscreen_script,
} from '../../src/main/services/fullscreen_svc.js';

describe('fullscreen_svc', () => {
  it('reads 64-bit native HWND buffers', () => {
    const buf = Buffer.alloc(8);
    buf.writeBigInt64LE(123456n, 0);
    expect(read_native_hwnd(buf)).toBe('123456');
  });

  it('resolves packaged vs dev script paths', () => {
    expect(
      resolve_fullscreen_script({
        is_packaged: true,
        resources_path: 'C:\\app\\resources',
      }),
    ).toMatch(/resources[\\/]win_fullscreen\.ps1$/);
    expect(
      resolve_fullscreen_script({ is_packaged: false, cwd: 'C:\\repo' }),
    ).toMatch(/scripts[\\/]win_fullscreen\.ps1$/);
  });

  it('emits fullscreen transitions and resets to false when disabled', () => {
    const fake_child = new EventEmitter();
    fake_child.stdout = new EventEmitter();
    fake_child.kill = vi.fn();

    const on_change = vi.fn();
    const svc = create_fullscreen_svc({
      platform: 'win32',
      exists_sync: () => true,
      spawn_fn: () => fake_child,
      get_hwnd: () => '999',
      on_change,
    });

    expect(svc.set_enabled(true)).toBe(true);
    fake_child.stdout.emit('data', Buffer.from('1\r\n'));
    expect(on_change).toHaveBeenLastCalledWith(true);

    svc.set_enabled(false);
    expect(fake_child.kill).toHaveBeenCalledTimes(1);
    expect(on_change).toHaveBeenLastCalledWith(false);
  });
});

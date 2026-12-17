import { describe, expect, it, vi } from 'vitest';
import { create_shortcut_svc } from '../../src/main/services/shortcut_svc.js';

describe('shortcut_svc', () => {
  it('registers, triggers, and cleanly unregisters previous shortcuts', () => {
    const callbacks = new Map();
    const register = vi.fn((accel, cb) => {
      callbacks.set(accel, cb);
      return true;
    });
    const unregister = vi.fn((accel) => callbacks.delete(accel));
    const on_trigger = vi.fn();

    const svc = create_shortcut_svc({
      global_shortcut: { register, unregister },
      on_trigger,
    });

    const s1 = svc.apply('Alt+R');
    expect(s1).toEqual({ accelerator: 'Alt+R', registered: true, error: '' });

    callbacks.get('Alt+R')();
    expect(on_trigger).toHaveBeenCalledTimes(1);

    const s2 = svc.apply('off');
    expect(unregister).toHaveBeenCalledWith('Alt+R');
    expect(s2).toEqual({ accelerator: 'off', registered: false, error: '' });
  });

  it('reports conflict error when registration returns false', () => {
    const svc = create_shortcut_svc({
      global_shortcut: { register: () => false, unregister: vi.fn() },
    });

    const st = svc.apply('Alt+Space');
    expect(st.registered).toBe(false);
    expect(st.error).toContain('Alt+Space');
  });
});

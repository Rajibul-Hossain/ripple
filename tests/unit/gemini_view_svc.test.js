import { describe, expect, it, vi } from 'vitest';
import {
  create_gemini_view_svc,
  is_auth_url,
  normalize_view_bounds,
} from '../../src/main/services/gemini_view_svc.js';

describe('gemini_view_svc helpers', () => {
  it('allows Google auth hosts and blocks unrelated external links', () => {
    expect(is_auth_url('https://accounts.google.com/v3/signin')).toBe(true);
    expect(is_auth_url('https://gemini.google.com/app')).toBe(true);
    expect(is_auth_url('https://example.com/article')).toBe(false);
    expect(is_auth_url('javascript:alert(1)')).toBe(false);
  });

  it('validates and rounds view bounds', () => {
    expect(
      normalize_view_bounds({ x: 10.4, y: 40.6, width: 399.2, height: 210.8 }),
    ).toEqual({
      x: 10,
      y: 41,
      width: 399,
      height: 211,
    });
    expect(
      normalize_view_bounds({ x: -20, y: 40, width: 300, height: 200 }),
    ).toBeNull();
    expect(
      normalize_view_bounds({ x: 10, y: 40, width: 40, height: 200 }),
    ).toBeNull();
  });
});

describe('create_gemini_view_svc', () => {
  it('lazy-loads Gemini without overriding User-Agent, updates bounds, and detaches on hide', () => {
    const load_url = vi.fn();
    const set_bounds = vi.fn();
    const set_ua = vi.fn();
    const add_child = vi.fn();
    const remove_child = vi.fn();

    class FakeView {
      constructor() {
        this.setBounds = set_bounds;
        this.setBackgroundColor = vi.fn();
        this.webContents = {
          isDestroyed: () => false,
          setUserAgent: set_ua,
          setZoomFactor: vi.fn(),
          setWindowOpenHandler: vi.fn(),
          on: vi.fn(),
          loadURL: load_url,
          getURL: () => 'https://gemini.google.com/app',
        };
      }
    }

    const fake_session = {
      fromPartition: () => ({
        setUserAgent: set_ua,
        clearStorageData: vi.fn(),
      }),
    };

    const fake_win = {
      isDestroyed: () => false,
      contentView: { addChildView: add_child, removeChildView: remove_child },
    };

    const svc = create_gemini_view_svc({
      WebContentsView: FakeView,
      session: fake_session,
      shell: { openExternal: vi.fn() },
      get_window: () => fake_win,
    });

    const shown = svc.sync({
      visible: true,
      bounds: { x: 12, y: 50, width: 400, height: 220 },
    });
    expect(shown.ok).toBe(true);
    expect(add_child).toHaveBeenCalledTimes(1);
    expect(load_url).toHaveBeenCalledWith('https://gemini.google.com/app');
    expect(set_bounds).toHaveBeenCalledWith({
      x: 12,
      y: 50,
      width: 400,
      height: 220,
    });
    expect(set_ua).not.toHaveBeenCalled();

    svc.sync({ visible: false });
    expect(remove_child).toHaveBeenCalledTimes(1);
  });
});

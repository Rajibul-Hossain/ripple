import { describe, expect, it, vi } from 'vitest';
import {
  fetch_clipboard_safe,
  format_clip_age,
  mutate_clipboard_safe,
  normalize_clip_items,
} from '../../src/renderer/hooks/use_clipboard.js';

describe('clipboard hook helpers', () => {
  it('normalizes valid clipboard items and drops malformed rows', () => {
    const res = normalize_clip_items([
      { id: 'c1', text: 'npm test', preview: 'npm test', copied_at: 1000 },
      { id: 'c2', text: '  raw  ' },
      { id: 123, text: 'bad id' },
      null,
    ]);

    expect(res).toEqual([
      { id: 'c1', text: 'npm test', preview: 'npm test', copied_at: 1000 },
      { id: 'c2', text: '  raw  ', preview: 'raw', copied_at: 0 },
    ]);
    expect(normalize_clip_items(null)).toEqual([]);
  });

  it('formats concise relative timestamps across seconds, minutes, hours, and days', () => {
    const now = 1_700_000_000_000;
    expect(format_clip_age(now - 4_000, now)).toBe('now');
    expect(format_clip_age(now - 35_000, now)).toBe('35s');
    expect(format_clip_age(now - 5 * 60_000, now)).toBe('5m');
    expect(format_clip_age(now - 3 * 3_600_000, now)).toBe('3h');
    expect(format_clip_age(now - 2 * 86_400_000, now)).toBe('2d');
    expect(format_clip_age(0, now)).toBe('');
  });
});

describe('clipboard IPC wrappers', () => {
  it('fetches clipboard history safely and falls back to empty list on error', async () => {
    const api = {
      get_clipboard: vi
        .fn()
        .mockResolvedValue([
          { id: 'c1', text: 'hello', preview: 'hello', copied_at: 500 },
        ]),
    };

    expect(await fetch_clipboard_safe(api)).toEqual([
      { id: 'c1', text: 'hello', preview: 'hello', copied_at: 500 },
    ]);
    expect(await fetch_clipboard_safe(null)).toEqual([]);
    expect(
      await fetch_clipboard_safe({
        get_clipboard: vi.fn().mockRejectedValue(new Error('IPC error')),
      }),
    ).toEqual([]);
  });

  it('normalizes clipboard mutations and returns null on failure', async () => {
    const ok = await mutate_clipboard_safe(() =>
      Promise.resolve([
        { id: 'c2', text: 'copied', preview: 'copied', copied_at: 900 },
      ]),
    );
    expect(ok).toEqual([
      { id: 'c2', text: 'copied', preview: 'copied', copied_at: 900 },
    ]);

    const err = await mutate_clipboard_safe(() =>
      Promise.reject(new Error('Denied')),
    );
    expect(err).toBeNull();
  });
});

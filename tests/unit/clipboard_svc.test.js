import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  create_clipboard_svc,
  make_clip_preview,
} from '../../src/main/services/clipboard_svc.js';

function create_fake_clipboard(initial = '', { async_mode = true } = {}) {
  let val = initial;
  return {
    get: () => val,
    set: (next) => {
      val = next;
    },
    readText: vi.fn(() => (async_mode ? Promise.resolve(val) : val)),
    writeText: vi.fn((next) => {
      val = next;
      return async_mode ? Promise.resolve() : undefined;
    }),
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('make_clip_preview', () => {
  it('collapses multiline whitespace and truncates long snippets', () => {
    expect(make_clip_preview('  hello \n\t world  ')).toBe('hello world');
    expect(make_clip_preview('a'.repeat(95), 20)).toBe(`${'a'.repeat(19)}…`);
    expect(make_clip_preview(null)).toBe('');
  });
});

describe('create_clipboard_svc', () => {
  it('seeds initial async clipboard silently on start without firing toast event', async () => {
    vi.useFakeTimers();
    const clip = create_fake_clipboard('initial snippet');
    const on_change = vi.fn();

    const svc = create_clipboard_svc({
      clipboard_api: clip,
      on_change,
      poll_ms: 500,
    });
    svc.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(svc.get_history()).toHaveLength(1);
    expect(svc.get_history()[0].text).toBe('initial snippet');
    expect(on_change).toHaveBeenCalledTimes(1);
    expect(on_change.mock.calls[0][0].notify).toBe(false);

    await vi.advanceTimersByTimeAsync(1200);
    expect(on_change).toHaveBeenCalledTimes(1);
    svc.stop();
  });

  it('detects new async copies, deduplicates, and emits live update payload', async () => {
    const clip = create_fake_clipboard('');
    const on_change = vi.fn();
    let tick = 1000;

    const svc = create_clipboard_svc({
      clipboard_api: clip,
      on_change,
      now_fn: () => (tick += 100),
    });

    clip.set('first');
    await svc.poll_once();
    clip.set('second');
    await svc.poll_once();
    clip.set('first');
    await svc.poll_once();

    const hist = svc.get_history();
    expect(hist.map((item) => item.text)).toEqual(['first', 'second']);
    expect(on_change).toHaveBeenCalledTimes(3);
    expect(on_change.mock.calls[2][0]).toMatchObject({
      notify: true,
      latest: { text: 'first', preview: 'first' },
    });
  });

  it('supports synchronous clipboard APIs alongside Electron 44+ Promise APIs', async () => {
    const clip = create_fake_clipboard('sync-text', { async_mode: false });
    const svc = create_clipboard_svc({ clipboard_api: clip });

    const res = await svc.poll_once();
    expect(res?.text).toBe('sync-text');
    expect(svc.get_history()).toHaveLength(1);
  });

  it('ignores whitespace-only text and enforces max_items cap', async () => {
    const clip = create_fake_clipboard('   \n\t ');
    const svc = create_clipboard_svc({ clipboard_api: clip, max_items: 3 });

    expect(await svc.poll_once()).toBeNull();
    expect(svc.get_history()).toEqual([]);

    for (const val of ['one', 'two', 'three', 'four']) {
      clip.set(val);
      await svc.poll_once();
    }

    expect(svc.get_history().map((item) => item.text)).toEqual([
      'four',
      'three',
      'two',
    ]);
  });

  it('writes back on copy_item without double-triggering on next poll', async () => {
    const clip = create_fake_clipboard('');
    const on_change = vi.fn();
    const svc = create_clipboard_svc({ clipboard_api: clip, on_change });

    clip.set('alpha');
    await svc.poll_once();
    clip.set('beta');
    await svc.poll_once();

    on_change.mockClear();
    const res = await svc.copy_item('alpha');

    expect(clip.writeText).toHaveBeenCalledWith('alpha');
    expect(res.map((item) => item.text)).toEqual(['alpha', 'beta']);
    expect(on_change).toHaveBeenCalledTimes(1);
    expect(on_change.mock.calls[0][0].notify).toBe(false);

    expect(await svc.poll_once()).toBeNull();
    expect(on_change).toHaveBeenCalledTimes(1);
  });

  it('keeps cleared or removed text from immediately reappearing on poll', async () => {
    const clip = create_fake_clipboard('secret-note');
    const svc = create_clipboard_svc({ clipboard_api: clip });

    await svc.poll_once({ notify: false });
    const id = svc.get_history()[0].id;

    svc.remove_item(id);
    expect(svc.get_history()).toEqual([]);
    expect(await svc.poll_once()).toBeNull();

    clip.set('another-note');
    await svc.poll_once();
    expect(svc.get_history()).toHaveLength(1);

    await svc.clear();
    expect(svc.get_history()).toEqual([]);
    expect(await svc.poll_once()).toBeNull();
  });
});

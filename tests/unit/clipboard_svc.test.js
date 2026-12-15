import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  create_clipboard_svc,
  make_clip_preview,
} from '../../src/main/services/clipboard_svc.js';

function create_fake_clipboard(initial = '') {
  let val = initial;
  return {
    get: () => val,
    set: (next) => {
      val = next;
    },
    readText: vi.fn(() => val),
    writeText: vi.fn((next) => {
      val = next;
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
  it('seeds initial clipboard silently on start without firing toast event', () => {
    vi.useFakeTimers();
    const clip = create_fake_clipboard('initial snippet');
    const on_change = vi.fn();

    const svc = create_clipboard_svc({
      clipboard_api: clip,
      on_change,
      poll_ms: 500,
    });
    svc.start();

    expect(svc.get_history()).toHaveLength(1);
    expect(svc.get_history()[0].text).toBe('initial snippet');
    expect(on_change).toHaveBeenCalledTimes(1);
    expect(on_change.mock.calls[0][0].notify).toBe(false);

    vi.advanceTimersByTime(1200);
    expect(on_change).toHaveBeenCalledTimes(1);
    svc.stop();
  });

  it('detects new copies, deduplicates, and emits live update payload', () => {
    const clip = create_fake_clipboard('');
    const on_change = vi.fn();
    let tick = 1000;

    const svc = create_clipboard_svc({
      clipboard_api: clip,
      on_change,
      now_fn: () => (tick += 100),
    });

    clip.set('first');
    svc.poll_once();
    clip.set('second');
    svc.poll_once();
    clip.set('first');
    svc.poll_once();

    const hist = svc.get_history();
    expect(hist.map((item) => item.text)).toEqual(['first', 'second']);
    expect(on_change).toHaveBeenCalledTimes(3);
    expect(on_change.mock.calls[2][0]).toMatchObject({
      notify: true,
      latest: { text: 'first', preview: 'first' },
    });
  });

  it('ignores whitespace-only text and enforces max_items cap', () => {
    const clip = create_fake_clipboard('   \n\t ');
    const svc = create_clipboard_svc({ clipboard_api: clip, max_items: 3 });

    expect(svc.poll_once()).toBeNull();
    expect(svc.get_history()).toEqual([]);

    for (const val of ['one', 'two', 'three', 'four']) {
      clip.set(val);
      svc.poll_once();
    }

    expect(svc.get_history().map((item) => item.text)).toEqual([
      'four',
      'three',
      'two',
    ]);
  });

  it('writes back on copy_item without double-triggering on next poll', () => {
    const clip = create_fake_clipboard('');
    const on_change = vi.fn();
    const svc = create_clipboard_svc({ clipboard_api: clip, on_change });

    clip.set('alpha');
    svc.poll_once();
    clip.set('beta');
    svc.poll_once();

    on_change.mockClear();
    const res = svc.copy_item('alpha');

    expect(clip.writeText).toHaveBeenCalledWith('alpha');
    expect(res.map((item) => item.text)).toEqual(['alpha', 'beta']);
    expect(on_change).toHaveBeenCalledTimes(1);
    expect(on_change.mock.calls[0][0].notify).toBe(false);

    expect(svc.poll_once()).toBeNull();
    expect(on_change).toHaveBeenCalledTimes(1);
  });

  it('keeps cleared or removed text from immediately reappearing on poll', () => {
    const clip = create_fake_clipboard('secret-note');
    const svc = create_clipboard_svc({ clipboard_api: clip });

    svc.poll_once({ notify: false });
    const id = svc.get_history()[0].id;

    svc.remove_item(id);
    expect(svc.get_history()).toEqual([]);
    expect(svc.poll_once()).toBeNull();

    clip.set('another-note');
    svc.poll_once();
    expect(svc.get_history()).toHaveLength(1);

    svc.clear();
    expect(svc.get_history()).toEqual([]);
    expect(svc.poll_once()).toBeNull();
  });
});

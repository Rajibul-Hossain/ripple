import { describe, expect, it, vi } from 'vitest';
import {
  count_task_stats,
  fetch_tasks_safe,
  mutate_tasks_safe,
  normalize_tasks,
} from '../../src/renderer/hooks/use_tasks.js';

describe('tasks hook helpers', () => {
  it('normalizes valid tasks and computes remaining/done stats', () => {
    const list = normalize_tasks([
      { id: 't1', text: 'Solve exemplar', done: false, created_at: 10 },
      { id: 't2', text: 'Push code', done: 1, created_at: 20 },
      { id: null, text: 'broken' },
    ]);

    expect(list).toEqual([
      { id: 't1', text: 'Solve exemplar', done: false, created_at: 10 },
      { id: 't2', text: 'Push code', done: true, created_at: 20 },
    ]);
    expect(count_task_stats(list)).toEqual({ total: 2, remaining: 1, done: 1 });
    expect(count_task_stats(null)).toEqual({ total: 0, remaining: 0, done: 0 });
  });
});

describe('tasks IPC wrappers', () => {
  it('fetches persisted tasks safely and falls back to empty array on error', async () => {
    const api = {
      get_tasks: vi
        .fn()
        .mockResolvedValue([
          { id: 't1', text: 'Review notes', done: false, created_at: 100 },
        ]),
    };

    expect(await fetch_tasks_safe(api)).toHaveLength(1);
    expect(await fetch_tasks_safe(null)).toEqual([]);
    expect(
      await fetch_tasks_safe({
        get_tasks: vi.fn().mockRejectedValue(new Error('IPC down')),
      }),
    ).toEqual([]);
  });

  it('normalizes task mutations and catches rejected IPC calls cleanly', async () => {
    const ok = await mutate_tasks_safe(
      () =>
        Promise.resolve({
          ok: true,
          task: { id: 't1', text: 'New task', done: false, created_at: 5 },
          tasks: [{ id: 't1', text: 'New task', done: false, created_at: 5 }],
          error: '',
        }),
      'Fallback',
    );
    expect(ok).toMatchObject({
      ok: true,
      task: { id: 't1' },
      removed: 0,
      error: '',
    });
    expect(ok.tasks).toHaveLength(1);

    const cleared = await mutate_tasks_safe(
      () => Promise.resolve({ ok: true, removed: 2, tasks: [] }),
      'Fallback',
    );
    expect(cleared).toMatchObject({ ok: true, removed: 2, tasks: [] });

    const err = await mutate_tasks_safe(
      () => Promise.reject(new Error('Disk full')),
      'Fallback',
    );
    expect(err).toEqual({
      ok: false,
      task: null,
      tasks: null,
      removed: 0,
      error: 'Disk full',
    });
  });
});

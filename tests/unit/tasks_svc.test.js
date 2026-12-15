import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  create_tasks_svc,
  sanitize_task,
} from '../../src/main/services/tasks_svc.js';

const temp_dirs = [];

async function make_temp_dir() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ripple-tasks-'));
  temp_dirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (temp_dirs.length > 0) {
    await fs.rm(temp_dirs.pop(), { recursive: true, force: true });
  }
});

describe('sanitize_task', () => {
  it('validates task shape and drops malformed records', () => {
    expect(
      sanitize_task({
        id: 't1',
        text: '  Finish maths  ',
        done: 1,
        created_at: 10,
      }),
    ).toEqual({
      id: 't1',
      text: 'Finish maths',
      done: true,
      created_at: 10,
    });
    expect(sanitize_task({ id: '', text: 'Missing id' })).toBeNull();
    expect(sanitize_task({ id: 't2', text: '   ' })).toBeNull();
    expect(sanitize_task(null)).toBeNull();
  });
});

describe('create_tasks_svc', () => {
  it('persists added, toggled, removed, and cleared tasks across restarts', async () => {
    const dir = await make_temp_dir();
    let clock = 1000;
    const svc1 = create_tasks_svc(dir, { now_fn: () => (clock += 50) });

    const r1 = await svc1.add_task('Revise trigonometry');
    const r2 = await svc1.add_task('Push Ripple commits');
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(r2.tasks.map((t) => t.text)).toEqual([
      'Push Ripple commits',
      'Revise trigonometry',
    ]);

    const toggled = await svc1.toggle_task(r1.task.id);
    expect(toggled.ok).toBe(true);
    expect(toggled.task.done).toBe(true);

    const svc2 = create_tasks_svc(dir);
    const reloaded = await svc2.get_tasks();
    expect(reloaded).toHaveLength(2);
    expect(reloaded.find((t) => t.id === r1.task.id)?.done).toBe(true);

    const cleared = await svc2.clear_done();
    expect(cleared.removed).toBe(1);
    expect(cleared.tasks.map((t) => t.text)).toEqual(['Push Ripple commits']);

    const removed = await svc2.remove_task(r2.task.id);
    expect(removed.ok).toBe(true);
    expect(removed.tasks).toEqual([]);
  });

  it('rejects blank tasks and handles missing ids cleanly', async () => {
    const dir = await make_temp_dir();
    const svc = create_tasks_svc(dir);

    const blank = await svc.add_task('   ');
    expect(blank.ok).toBe(false);
    expect(blank.error).toContain('required');

    expect((await svc.toggle_task('nope')).ok).toBe(false);
    expect((await svc.remove_task('nope')).ok).toBe(false);
  });

  it('recovers gracefully from corrupted tasks.json', async () => {
    const dir = await make_temp_dir();
    await fs.writeFile(path.join(dir, 'tasks.json'), '{not-valid-json', 'utf8');

    const svc = create_tasks_svc(dir);
    expect(await svc.get_tasks()).toEqual([]);

    const added = await svc.add_task('Fresh start');
    expect(added.ok).toBe(true);
    expect(added.tasks).toHaveLength(1);
  });
});

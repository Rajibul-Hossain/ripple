import fs from 'node:fs/promises';
import path from 'node:path';

const max_tasks = 100;
const max_text_len = 160;

export function sanitize_task(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' ? raw.id.trim().slice(0, 64) : '';
  const text =
    typeof raw.text === 'string' ? raw.text.trim().slice(0, max_text_len) : '';
  if (!id || !text) return null;

  return {
    id,
    text,
    done: Boolean(raw.done),
    created_at: Number.isFinite(raw.created_at) ? raw.created_at : 0,
  };
}

export function create_tasks_svc(data_dir, { now_fn = Date.now } = {}) {
  const file_path = path.join(data_dir, 'tasks.json');
  let loaded = false;
  let tasks = [];
  let seq = 0;
  let queue = Promise.resolve();

  async function ensure_loaded() {
    if (loaded) return;
    loaded = true;
    try {
      const raw = await fs.readFile(file_path, 'utf8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        tasks = [];
        return;
      }
      const seen = new Set();
      tasks = parsed
        .map(sanitize_task)
        .filter((item) => {
          if (!item || seen.has(item.id)) return false;
          seen.add(item.id);
          return true;
        })
        .slice(0, max_tasks);
    } catch {
      tasks = [];
    }
  }

  async function persist(next_tasks) {
    await fs.mkdir(data_dir, { recursive: true });
    const tmp_path = `${file_path}.tmp`;
    await fs.writeFile(
      tmp_path,
      `${JSON.stringify(next_tasks, null, 2)}\n`,
      'utf8',
    );
    await fs.rename(tmp_path, file_path);
    tasks = next_tasks;
  }

  function snapshot() {
    return tasks.map((item) => ({ ...item }));
  }

  function enqueue(fn) {
    const res = queue.then(async () => {
      await ensure_loaded();
      return fn();
    });
    queue = res.catch(() => {});
    return res;
  }

  function get_tasks() {
    return enqueue(() => snapshot());
  }

  function add_task(raw_text) {
    return enqueue(async () => {
      const text =
        typeof raw_text === 'string'
          ? raw_text.trim().slice(0, max_text_len)
          : '';
      if (!text) {
        return {
          ok: false,
          task: null,
          tasks: snapshot(),
          error: 'Task text is required',
        };
      }

      const task = {
        id: `task_${now_fn()}_${++seq}`,
        text,
        done: false,
        created_at: now_fn(),
      };

      const next = [task, ...tasks].slice(0, max_tasks);
      await persist(next);
      return { ok: true, task: { ...task }, tasks: snapshot(), error: '' };
    });
  }

  function toggle_task(id) {
    return enqueue(async () => {
      if (typeof id !== 'string') {
        return { ok: false, task: null, tasks: snapshot() };
      }
      const idx = tasks.findIndex((item) => item.id === id);
      if (idx < 0) {
        return { ok: false, task: null, tasks: snapshot() };
      }

      const updated = { ...tasks[idx], done: !tasks[idx].done };
      const next = tasks.slice();
      next[idx] = updated;
      await persist(next);
      return { ok: true, task: { ...updated }, tasks: snapshot() };
    });
  }

  function remove_task(id) {
    return enqueue(async () => {
      if (typeof id !== 'string') {
        return { ok: false, tasks: snapshot() };
      }
      const next = tasks.filter((item) => item.id !== id);
      if (next.length === tasks.length) {
        return { ok: false, tasks: snapshot() };
      }
      await persist(next);
      return { ok: true, tasks: snapshot() };
    });
  }

  function clear_done() {
    return enqueue(async () => {
      const next = tasks.filter((item) => !item.done);
      const removed = tasks.length - next.length;
      if (removed > 0) {
        await persist(next);
      }
      return { ok: true, removed, tasks: snapshot() };
    });
  }

  return {
    get_tasks,
    add_task,
    toggle_task,
    remove_task,
    clear_done,
  };
}

import { useCallback, useEffect, useState } from 'react';

export function normalize_tasks(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item) =>
        item && typeof item.id === 'string' && typeof item.text === 'string',
    )
    .map((item) => ({
      id: item.id,
      text: item.text,
      done: Boolean(item.done),
      created_at: Number.isFinite(item.created_at) ? item.created_at : 0,
    }));
}

export function count_task_stats(list) {
  if (!Array.isArray(list)) {
    return { total: 0, remaining: 0, done: 0 };
  }
  const done = list.reduce((acc, item) => acc + (item?.done ? 1 : 0), 0);
  const total = list.length;
  return { total, remaining: total - done, done };
}

export async function fetch_tasks_safe(api) {
  if (!api?.get_tasks) return [];
  try {
    return normalize_tasks(await api.get_tasks());
  } catch {
    return [];
  }
}

export async function mutate_tasks_safe(fn, fallback_err) {
  if (typeof fn !== 'function') {
    return {
      ok: false,
      task: null,
      tasks: null,
      removed: 0,
      error: fallback_err,
    };
  }
  try {
    const res = await fn();
    if (!res || typeof res !== 'object') {
      return {
        ok: false,
        task: null,
        tasks: null,
        removed: 0,
        error: fallback_err,
      };
    }
    return {
      ok: Boolean(res.ok),
      task: res.task && typeof res.task === 'object' ? res.task : null,
      tasks: Array.isArray(res.tasks) ? normalize_tasks(res.tasks) : null,
      removed: Number.isFinite(res.removed) ? res.removed : 0,
      error: typeof res.error === 'string' ? res.error : '',
    };
  } catch (err) {
    return {
      ok: false,
      task: null,
      tasks: null,
      removed: 0,
      error: err?.message || fallback_err,
    };
  }
}

export function use_tasks() {
  const [tasks, set_tasks] = useState([]);
  const [busy, set_busy] = useState(false);
  const [err, set_err] = useState('');

  useEffect(() => {
    let active = true;
    fetch_tasks_safe(window.ripple).then((list) => {
      if (active) set_tasks(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const add_task = useCallback(async (text) => {
    set_busy(true);
    set_err('');
    const res = await mutate_tasks_safe(
      () => window.ripple?.add_task(text),
      'Could not add task',
    );
    if (res.tasks) set_tasks(res.tasks);
    if (!res.ok) set_err(res.error || 'Could not add task');
    set_busy(false);
    return res;
  }, []);

  const toggle_task = useCallback(async (id) => {
    set_busy(true);
    set_err('');
    const res = await mutate_tasks_safe(
      () => window.ripple?.toggle_task(id),
      'Could not update task',
    );
    if (res.tasks) set_tasks(res.tasks);
    if (!res.ok && res.error) set_err(res.error);
    set_busy(false);
    return res;
  }, []);

  const remove_task = useCallback(async (id) => {
    set_busy(true);
    set_err('');
    const res = await mutate_tasks_safe(
      () => window.ripple?.remove_task(id),
      'Could not remove task',
    );
    if (res.tasks) set_tasks(res.tasks);
    if (!res.ok && res.error) set_err(res.error);
    set_busy(false);
    return res;
  }, []);

  const clear_done = useCallback(async () => {
    set_busy(true);
    set_err('');
    const res = await mutate_tasks_safe(
      () => window.ripple?.clear_done_tasks(),
      'Could not clear completed tasks',
    );
    if (res.tasks) set_tasks(res.tasks);
    set_busy(false);
    return res;
  }, []);

  return {
    tasks,
    stats: count_task_stats(tasks),
    busy,
    err,
    set_err,
    add_task,
    toggle_task,
    remove_task,
    clear_done,
  };
}

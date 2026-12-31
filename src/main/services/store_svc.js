import fs from 'node:fs/promises';
import path from 'node:path';
import { default_launchers, default_settings } from '../../shared/defaults.js';
import {
  is_allowed_launcher_uri,
  sanitize_settings,
} from '../../shared/validators.js';

async function read_json(file_path, fallback) {
  try {
    const raw = await fs.readFile(file_path, 'utf8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

async function write_json_atomic(file_path, data) {
  await fs.mkdir(path.dirname(file_path), { recursive: true });
  const tmp_path = `${file_path}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp_path, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  await fs.rename(tmp_path, file_path);
}

function sanitize_tasks(items) {
  if (!Array.isArray(items)) return [];
  return items
    .filter((t) => t && typeof t.id === 'string' && typeof t.text === 'string')
    .map((t) => ({
      id: t.id.slice(0, 64),
      text: t.text.trim().slice(0, 200),
      done: Boolean(t.done),
      created_at: Number.isFinite(t.created_at) ? t.created_at : Date.now(),
    }))
    .filter((t) => t.text.length > 0)
    .slice(0, 100);
}

function sanitize_launchers(items) {
  if (!Array.isArray(items)) return [...default_launchers];
  const valid = items
    .filter(
      (item) =>
        item &&
        typeof item.label === 'string' &&
        is_allowed_launcher_uri(item.uri),
    )
    .map((item, idx) => ({
      id:
        typeof item.id === 'string' && item.id
          ? item.id.slice(0, 40)
          : `custom_${idx}`,
      label: item.label.trim().slice(0, 24),
      uri: item.uri.trim(),
    }))
    .filter((item) => item.label.length > 0)
    .slice(0, 12);

  return valid.length > 0 ? valid : [...default_launchers];
}

function sanitize_changelog_state(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    last_seen_version:
      typeof obj.last_seen_version === 'string'
        ? obj.last_seen_version.trim().slice(0, 32)
        : '',
  };
}

export function create_store_svc(base_dir) {
  const settings_file = path.join(base_dir, 'settings.json');
  const tasks_file = path.join(base_dir, 'tasks.json');
  const launchers_file = path.join(base_dir, 'launchers.json');
  const changelog_file = path.join(base_dir, 'changelog_state.json');

  let settings_cache = null;
  let changelog_cache = null;

  async function get_settings() {
    if (settings_cache) return settings_cache;
    const raw = await read_json(settings_file, {});
    settings_cache = sanitize_settings(raw, default_settings);
    return settings_cache;
  }

  async function update_settings(patch) {
    const current = await get_settings();
    const next = sanitize_settings(patch, current);
    settings_cache = next;
    await write_json_atomic(settings_file, next);
    return next;
  }

  async function reset_settings() {
    settings_cache = { ...default_settings };
    await write_json_atomic(settings_file, settings_cache);
    return settings_cache;
  }

  async function get_tasks() {
    const raw = await read_json(tasks_file, []);
    return sanitize_tasks(raw);
  }

  async function save_tasks(tasks) {
    const clean = sanitize_tasks(tasks);
    await write_json_atomic(tasks_file, clean);
    return clean;
  }

  async function get_launchers() {
    const raw = await read_json(launchers_file, null);
    return sanitize_launchers(raw);
  }

  async function save_launchers(launchers) {
    const clean = sanitize_launchers(launchers);
    await write_json_atomic(launchers_file, clean);
    return clean;
  }

  async function get_changelog_state() {
    if (changelog_cache) return changelog_cache;
    const raw = await read_json(changelog_file, {});
    changelog_cache = sanitize_changelog_state(raw);
    return changelog_cache;
  }

  async function mark_changelog_seen(version) {
    const clean_ver =
      typeof version === 'string' ? version.trim().slice(0, 32) : '';
    const next = { last_seen_version: clean_ver };
    changelog_cache = next;
    await write_json_atomic(changelog_file, next);
    return next;
  }

  return {
    get_settings,
    update_settings,
    reset_settings,
    get_tasks,
    save_tasks,
    get_launchers,
    save_launchers,
    get_changelog_state,
    mark_changelog_seen,
  };
}

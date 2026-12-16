import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import {
  ai_providers,
  resolve_ai_provider,
} from '../../shared/ai_providers.js';

export function create_ai_key_svc({ file_path, safe_storage } = {}) {
  let cache = null;

  async function load_store() {
    if (cache) return cache;
    if (!file_path) {
      cache = {};
      return cache;
    }
    try {
      const raw = await readFile(file_path, 'utf8');
      const parsed = JSON.parse(raw);
      cache =
        parsed && typeof parsed === 'object' && !Array.isArray(parsed)
          ? parsed
          : {};
    } catch {
      cache = {};
    }
    return cache;
  }

  async function persist_store(data) {
    cache = { ...data };
    if (!file_path) return;
    await mkdir(dirname(file_path), { recursive: true });
    const tmp_path = `${file_path}.tmp`;
    await writeFile(tmp_path, JSON.stringify(cache, null, 2), 'utf8');
    await rename(tmp_path, file_path);
  }

  function can_encrypt() {
    return Boolean(
      safe_storage &&
      typeof safe_storage.isEncryptionAvailable === 'function' &&
      safe_storage.isEncryptionAvailable(),
    );
  }

  async function get_key(provider_id) {
    const provider = resolve_ai_provider(provider_id);
    if (!provider.requires_key || !can_encrypt()) return '';
    const store = await load_store();
    const encoded = store[provider.id];
    if (typeof encoded !== 'string' || !encoded) return '';
    try {
      return safe_storage.decryptString(Buffer.from(encoded, 'base64'));
    } catch {
      return '';
    }
  }

  async function get_status() {
    const store = await load_store();
    const enc_ok = can_encrypt();
    const status = {};
    for (const id of Object.keys(ai_providers)) {
      const spec = ai_providers[id];
      const has_saved =
        enc_ok && typeof store[id] === 'string' && store[id].length > 0;
      status[id] = {
        has_key: spec.requires_key ? has_saved : true,
        requires_key: spec.requires_key,
      };
    }
    return status;
  }

  async function set_key(provider_id, raw_key) {
    const provider = resolve_ai_provider(provider_id);
    const trimmed = typeof raw_key === 'string' ? raw_key.trim() : '';
    if (!trimmed) {
      return delete_key(provider.id);
    }
    if (!can_encrypt()) {
      return {
        ok: false,
        status: await get_status(),
        error: 'OS credential encryption unavailable',
      };
    }
    const store = await load_store();
    const encrypted = safe_storage.encryptString(trimmed).toString('base64');
    await persist_store({ ...store, [provider.id]: encrypted });
    return { ok: true, status: await get_status(), error: '' };
  }

  async function delete_key(provider_id) {
    const provider = resolve_ai_provider(provider_id);
    const store = await load_store();
    const next = { ...store };
    delete next[provider.id];
    await persist_store(next);
    return { ok: true, status: await get_status(), error: '' };
  }

  return {
    get_key,
    set_key,
    delete_key,
    get_status,
  };
}

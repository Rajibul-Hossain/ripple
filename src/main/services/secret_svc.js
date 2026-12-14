import fs from 'node:fs/promises';
import path from 'node:path';
import { valid_ai_providers } from '../../shared/defaults.js';

export function mask_secret(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••${trimmed.slice(-4)}`;
}

async function read_vault(file_path) {
  try {
    const raw = await fs.readFile(file_path, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function write_vault_atomic(file_path, data) {
  await fs.mkdir(path.dirname(file_path), { recursive: true });
  const tmp_path = `${file_path}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp_path, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  await fs.rename(tmp_path, file_path);
}

export function create_secret_svc(base_dir, safe_storage) {
  const vault_file = path.join(base_dir, 'secrets.json');

  function assert_provider(provider) {
    if (!valid_ai_providers.includes(provider)) {
      throw new Error(`Unsupported AI provider: ${provider}`);
    }
  }

  function assert_crypto() {
    if (!safe_storage || !safe_storage.isEncryptionAvailable()) {
      throw new Error('OS credential encryption is unavailable');
    }
  }

  async function set_key(provider, raw_key) {
    assert_provider(provider);
    if (typeof raw_key !== 'string') {
      throw new Error('API key must be a string');
    }

    const trimmed = raw_key.trim();
    const vault = await read_vault(vault_file);

    if (!trimmed) {
      delete vault[provider];
      await write_vault_atomic(vault_file, vault);
      return '';
    }

    assert_crypto();
    const encrypted = safe_storage.encryptString(trimmed);
    vault[provider] = encrypted.toString('base64');
    await write_vault_atomic(vault_file, vault);
    return mask_secret(trimmed);
  }

  async function get_key(provider) {
    assert_provider(provider);
    const vault = await read_vault(vault_file);
    const encoded = vault[provider];
    if (typeof encoded !== 'string' || !encoded) return '';

    assert_crypto();
    try {
      return safe_storage.decryptString(Buffer.from(encoded, 'base64'));
    } catch {
      return '';
    }
  }

  async function get_key_hint(provider) {
    const key = await get_key(provider);
    return mask_secret(key);
  }

  async function has_key(provider) {
    assert_provider(provider);
    const vault = await read_vault(vault_file);
    return typeof vault[provider] === 'string' && vault[provider].length > 0;
  }

  return {
    set_key,
    get_key,
    get_key_hint,
    has_key,
  };
}

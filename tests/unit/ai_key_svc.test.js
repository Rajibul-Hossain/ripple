import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { create_ai_key_svc } from '../../src/main/services/ai_key_svc.js';

const temp_dirs = [];

function create_fake_safe_storage(available = true) {
  return {
    isEncryptionAvailable: () => available,
    encryptString: (plain) => Buffer.from(`enc:${plain}`, 'utf8'),
    decryptString: (buf) => {
      const str = buf.toString('utf8');
      if (!str.startsWith('enc:')) throw new Error('Bad ciphertext');
      return str.slice(4);
    },
  };
}

afterEach(async () => {
  while (temp_dirs.length > 0) {
    const dir = temp_dirs.pop();
    await rm(dir, { recursive: true, force: true });
  }
});

describe('create_ai_key_svc', () => {
  it('encrypts API keys on disk and decrypts them only via get_key', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ripple-ai-keys-'));
    temp_dirs.push(dir);
    const file_path = join(dir, 'ai_keys.json');

    const svc = create_ai_key_svc({
      file_path,
      safe_storage: create_fake_safe_storage(true),
    });

    const save_res = await svc.set_key('gemini', '  AIzaSecret123  ');
    expect(save_res.ok).toBe(true);
    expect(save_res.status.gemini).toEqual({
      has_key: true,
      requires_key: true,
    });
    expect(save_res.status.ollama).toEqual({
      has_key: true,
      requires_key: false,
    });

    const disk_raw = await readFile(file_path, 'utf8');
    expect(disk_raw).not.toContain('AIzaSecret123');
    expect(await svc.get_key('gemini')).toBe('AIzaSecret123');

    const del_res = await svc.delete_key('gemini');
    expect(del_res.status.gemini.has_key).toBe(false);
    expect(await svc.get_key('gemini')).toBe('');
  });

  it('refuses to save keys in plaintext when OS encryption is unavailable', async () => {
    const svc = create_ai_key_svc({
      safe_storage: create_fake_safe_storage(false),
    });

    const res = await svc.set_key('openai', 'sk-secret');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('encryption unavailable');
    expect(await svc.get_key('openai')).toBe('');
  });
});

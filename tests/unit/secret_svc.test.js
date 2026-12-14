import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  create_secret_svc,
  mask_secret,
} from '../../src/main/services/secret_svc.js';

function create_fake_safe_storage(available = true) {
  return {
    isEncryptionAvailable: () => available,
    encryptString: (plain) => Buffer.from(`enc:${plain}`, 'utf8'),
    decryptString: (buf) => {
      const text = buf.toString('utf8');
      if (!text.startsWith('enc:')) throw new Error('corrupt ciphertext');
      return text.slice(4);
    },
  };
}

let tmp_dir = '';

beforeEach(async () => {
  tmp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ripple-secret-'));
});

afterEach(async () => {
  if (tmp_dir) {
    await fs.rm(tmp_dir, { recursive: true, force: true });
  }
});

describe('mask_secret', () => {
  it('masks keys without exposing middle characters or short values', () => {
    expect(mask_secret('')).toBe('');
    expect(mask_secret('short')).toBe('••••••••');
    expect(mask_secret('gsk_1234567890abcd')).toBe('gsk_••••abcd');
  });
});

describe('create_secret_svc', () => {
  it('encrypts, persists, masks, and clears keys per provider', async () => {
    const crypto = create_fake_safe_storage(true);
    const svc = create_secret_svc(tmp_dir, crypto);

    const hint = await svc.set_key('groq', 'gsk_supersecret9876');
    expect(hint).toBe('gsk_••••9876');
    expect(await svc.has_key('groq')).toBe(true);
    expect(await svc.has_key('openai')).toBe(false);

    const raw_disk = await fs.readFile(
      path.join(tmp_dir, 'secrets.json'),
      'utf8',
    );
    expect(raw_disk).not.toContain('gsk_supersecret9876');

    const reloaded = create_secret_svc(tmp_dir, crypto);
    expect(await reloaded.get_key('groq')).toBe('gsk_supersecret9876');
    expect(await reloaded.get_key_hint('groq')).toBe('gsk_••••9876');

    expect(await reloaded.set_key('groq', '')).toBe('');
    expect(await reloaded.has_key('groq')).toBe(false);
    expect(await reloaded.get_key('groq')).toBe('');
  });

  it('rejects unsupported providers and unavailable OS encryption', async () => {
    const svc = create_secret_svc(tmp_dir, create_fake_safe_storage(false));

    await expect(svc.set_key('fake_ai', 'key123456789')).rejects.toThrow(
      'Unsupported AI provider',
    );
    await expect(svc.set_key('groq', 'gsk_123456789')).rejects.toThrow(
      'OS credential encryption is unavailable',
    );
  });

  it('returns empty string cleanly when secrets.json is corrupted', async () => {
    await fs.writeFile(path.join(tmp_dir, 'secrets.json'), '{broken', 'utf8');
    const svc = create_secret_svc(tmp_dir, create_fake_safe_storage(true));
    expect(await svc.get_key('groq')).toBe('');
    expect(await svc.has_key('groq')).toBe(false);
  });
});

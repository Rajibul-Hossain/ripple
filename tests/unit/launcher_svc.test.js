import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { create_launcher_svc } from '../../src/main/services/launcher_svc.js';
import {
  detect_brand_meta,
  max_launcher_pins,
  normalize_launcher_uri,
} from '../../src/shared/launcher_presets.js';

const temp_dirs = [];

async function make_temp_dir() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ripple-launchers-'));
  temp_dirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (temp_dirs.length > 0) {
    await fs.rm(temp_dirs.pop(), { recursive: true, force: true });
  }
});

describe('launcher_presets helpers', () => {
  it('normalizes bare domains, localhost, and explicit app URIs cleanly', () => {
    expect(normalize_launcher_uri('notion.so')).toBe('https://notion.so');
    expect(normalize_launcher_uri('localhost:5173')).toBe(
      'http://localhost:5173',
    );
    expect(normalize_launcher_uri('discord://')).toBe('discord://');
    expect(normalize_launcher_uri('two words')).toBe('');
  });

  it('auto-detects brand icon and accent color from URL or label', () => {
    expect(detect_brand_meta('https://chatgpt.com', 'ChatGPT')).toEqual({
      icon: 'spark',
      color: '#10A37F',
    });
    expect(detect_brand_meta('http://localhost:3000', 'Dev')).toEqual({
      icon: 'code',
      color: '#38BDF8',
    });
    expect(detect_brand_meta('https://example.org', 'Docs')).toEqual({
      icon: 'globe',
      color: '#60A5FA',
    });
  });
});

describe('create_launcher_svc', () => {
  it('opens allowlisted app URIs and rejects unsafe protocols', async () => {
    const open_external_fn = vi.fn().mockResolvedValue(undefined);
    const svc = create_launcher_svc({ open_external_fn });

    const ok = await svc.open_uri('discord://');
    expect(ok).toEqual({ ok: true, uri: 'discord://', error: '' });
    expect(open_external_fn).toHaveBeenCalledWith('discord://');

    const bad = await svc.open_uri('file:///C:/Windows/System32/cmd.exe');
    expect(bad.ok).toBe(false);
    expect(bad.error).toContain('Blocked');
    expect(open_external_fn).toHaveBeenCalledTimes(1);
  });

  it('resolves search queries and bare domains before calling shell openExternal', async () => {
    const open_external_fn = vi.fn().mockResolvedValue(undefined);
    const svc = create_launcher_svc({ open_external_fn });

    const dom = await svc.open_search('github.com');
    expect(dom).toMatchObject({
      ok: true,
      kind: 'url',
      url: 'https://github.com/',
      label: 'github.com',
    });

    const search = await svc.open_search('cbse class 10 maths');
    expect(search.ok).toBe(true);
    expect(search.kind).toBe('search');
    expect(search.url).toBe(
      'https://www.google.com/search?q=cbse%20class%2010%20maths',
    );

    const blank = await svc.open_search('   ');
    expect(blank.ok).toBe(false);
    expect(open_external_fn).toHaveBeenCalledTimes(2);
  });

  it('returns clean error envelope if OS shell fails to launch', async () => {
    const open_external_fn = vi
      .fn()
      .mockRejectedValue(new Error('No handler registered'));
    const svc = create_launcher_svc({ open_external_fn });

    const res = await svc.open_uri('spotify://');
    expect(res).toEqual({ ok: false, uri: '', error: 'No handler registered' });
  });

  it('persists added, reordered, removed, and reset launcher pins across restarts', async () => {
    const dir = await make_temp_dir();
    let clock = 1000;
    const svc1 = create_launcher_svc({
      data_dir: dir,
      now_fn: () => (clock += 20),
    });

    const initial = await svc1.get_pins();
    expect(initial).toHaveLength(6);

    const added = await svc1.add_pin({ label: 'Notion', uri: 'notion.so' });
    expect(added.ok).toBe(true);
    expect(added.pin).toMatchObject({
      label: 'Notion',
      uri: 'https://notion.so',
      icon: 'doc',
      color: '#F59E0B',
    });

    const moved = await svc1.move_pin(added.pin.id, -1);
    expect(moved.ok).toBe(true);
    expect(moved.pins[5].id).toBe(added.pin.id);

    const svc2 = create_launcher_svc({ data_dir: dir });
    const reloaded = await svc2.get_pins();
    expect(reloaded).toHaveLength(7);
    expect(reloaded[5].label).toBe('Notion');

    const removed = await svc2.remove_pin(added.pin.id);
    expect(removed.ok).toBe(true);
    expect(removed.pins).toHaveLength(6);

    const reset = await svc2.reset_pins();
    expect(reset.ok).toBe(true);
    expect(reset.pins.map((p) => p.label)).toEqual([
      'Spotify',
      'Discord',
      'YouTube',
      'GitHub',
      'Gmail',
      'WhatsApp',
    ]);
  });

  it('rejects blocked URIs, enforces max pin cap, and recovers from corrupted JSON', async () => {
    const dir = await make_temp_dir();
    await fs.writeFile(path.join(dir, 'launchers.json'), '{broken', 'utf8');

    const svc = create_launcher_svc({ data_dir: dir });
    expect(await svc.get_pins()).toHaveLength(6);

    const blocked = await svc.add_pin({
      label: 'Shell',
      uri: 'file:///C:/Windows/cmd.exe',
    });
    expect(blocked.ok).toBe(false);

    for (let i = 0; i < max_launcher_pins - 6; i += 1) {
      const res = await svc.add_pin({
        label: `App ${i}`,
        uri: `https://app${i}.example.com`,
      });
      expect(res.ok).toBe(true);
    }

    const overflow = await svc.add_pin({
      label: 'Extra',
      uri: 'https://extra.example.com',
    });
    expect(overflow.ok).toBe(false);
    expect(overflow.error).toContain(`Maximum ${max_launcher_pins}`);
  });
});

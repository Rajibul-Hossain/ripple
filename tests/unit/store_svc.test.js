import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  default_launchers,
  default_settings,
} from '../../src/shared/defaults.js';
import { create_store_svc } from '../../src/main/services/store_svc.js';

let tmp_dir = '';

beforeEach(async () => {
  tmp_dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ripple-store-'));
});

afterEach(async () => {
  if (tmp_dir) {
    await fs.rm(tmp_dir, { recursive: true, force: true });
  }
});

describe('create_store_svc', () => {
  it('returns default settings on fresh directory and persists partial updates', async () => {
    const store = create_store_svc(tmp_dir);
    expect(await store.get_settings()).toEqual(default_settings);

    const updated = await store.update_settings({
      theme: 'sleek_black',
      island_border: true,
      weather_location: 'Kolkata',
    });

    expect(updated.theme).toBe('sleek_black');
    expect(updated.island_border).toBe(true);
    expect(updated.weather_location).toBe('Kolkata');

    const reloaded_store = create_store_svc(tmp_dir);
    const reloaded = await reloaded_store.get_settings();
    expect(reloaded.theme).toBe('sleek_black');
    expect(reloaded.weather_location).toBe('Kolkata');
  });

  it('recovers cleanly if settings.json is corrupted on disk', async () => {
    await fs.writeFile(
      path.join(tmp_dir, 'settings.json'),
      '{bad json',
      'utf8',
    );
    const store = create_store_svc(tmp_dir);
    expect(await store.get_settings()).toEqual(default_settings);
  });

  it('persists sanitized tasks and drops empty entries', async () => {
    const store = create_store_svc(tmp_dir);
    const saved = await store.save_tasks([
      {
        id: '1',
        text: '  Finish Physics chapter  ',
        done: false,
        created_at: 1000,
      },
      { id: '2', text: '   ', done: false, created_at: 2000 },
    ]);

    expect(saved).toHaveLength(1);
    expect(saved[0].text).toBe('Finish Physics chapter');
    expect(await store.get_tasks()).toEqual(saved);
  });

  it('falls back to default launchers and filters unsafe URIs', async () => {
    const store = create_store_svc(tmp_dir);
    expect(await store.get_launchers()).toEqual([...default_launchers]);

    const saved = await store.save_launchers([
      { id: 'gh', label: 'github', uri: 'https://github.com' },
      { id: 'bad', label: 'cmd', uri: 'file:///C:/Windows/System32/cmd.exe' },
    ]);

    expect(saved).toEqual([
      { id: 'gh', label: 'github', uri: 'https://github.com' },
    ]);
  });
});

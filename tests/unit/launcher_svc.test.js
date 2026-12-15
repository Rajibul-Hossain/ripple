import { describe, expect, it, vi } from 'vitest';
import { create_launcher_svc } from '../../src/main/services/launcher_svc.js';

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
});

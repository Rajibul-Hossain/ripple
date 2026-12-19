import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { create_shelf_svc } from '../../src/main/services/shelf_svc.js';
import {
  create_beam_svc,
  rank_lan_interfaces,
} from '../../src/main/services/beam_svc.js';

const cleanup_tasks = [];

function make_temp_dir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ripple-beam-'));
  cleanup_tasks.push(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

afterEach(async () => {
  while (cleanup_tasks.length > 0) {
    const fn = cleanup_tasks.pop();
    await fn();
  }
});

describe('rank_lan_interfaces', () => {
  it('ranks real Wi-Fi and Ethernet LAN IPs above WSL, Tailscale, and VPN adapters', () => {
    const ranked = rank_lan_interfaces({
      'vEthernet (WSL)': [
        { family: 'IPv4', internal: false, address: '172.24.80.1' },
      ],
      Tailscale: [{ family: 'IPv4', internal: false, address: '100.88.12.5' }],
      PrivadoVPN: [{ family: 'IPv4', internal: false, address: '10.8.0.2' }],
      Loopback: [{ family: 'IPv4', internal: true, address: '127.0.0.1' }],
      APIPA: [{ family: 'IPv4', internal: false, address: '169.254.10.2' }],
      'Wi-Fi': [{ family: 'IPv4', internal: false, address: '192.168.1.42' }],
      Ethernet: [{ family: 'IPv4', internal: false, address: '192.168.1.50' }],
    });

    expect(ranked[0]).toMatchObject({
      name: 'Wi-Fi',
      address: '192.168.1.42',
      virtual: false,
    });
    expect(ranked[1]).toMatchObject({
      name: 'Ethernet',
      address: '192.168.1.50',
      virtual: false,
    });
    expect(ranked.some((i) => i.address === '127.0.0.1')).toBe(false);
    expect(ranked.some((i) => i.address === '169.254.10.2')).toBe(false);
    expect(ranked.find((i) => i.name === 'Tailscale')?.virtual).toBe(true);
  });
});

describe('beam_svc', () => {
  it('serves shelf downloads, rejects bad tokens, and streams phone uploads to shelf', async () => {
    const data_dir = make_temp_dir();
    const user_dir = make_temp_dir();
    const sample_file = path.join(user_dir, 'report.txt');
    fs.writeFileSync(sample_file, 'hello from windows pc', 'utf8');

    const shelf_svc = create_shelf_svc({ data_dir });
    const added = await shelf_svc.add_files([sample_file]);
    const item_id = added.items[0].id;

    const on_incoming = vi.fn();
    const beam_svc = create_beam_svc({
      shelf_svc,
      on_incoming,
      get_interfaces: () => ({
        'Wi-Fi': [{ family: 'IPv4', internal: false, address: '127.0.0.1' }],
      }),
      qr_to_svg: async (url) => `<svg data-url="${url}"></svg>`,
    });
    cleanup_tasks.push(() => beam_svc.stop());

    const state = await beam_svc.start({ focus_item_id: item_id });
    expect(state.active).toBe(true);
    expect(state.port).toBeGreaterThan(0);
    expect(state.url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/s\/[a-f0-9]+$/);
    expect(state.qr_data_url).toMatch(/^data:image\/svg\+xml/);

    // Invalid token is rejected with 403
    const bad = await fetch(
      `http://127.0.0.1:${state.port}/s/wrongtoken/items`,
    );
    expect(bad.status).toBe(403);

    // Portal HTML renders
    const html_res = await fetch(state.url);
    expect(html_res.status).toBe(200);
    expect(await html_res.text()).toContain('Ripple Portal');

    // Items JSON returns PC shelf item
    const items_res = await fetch(`${state.url}/items`);
    expect(items_res.status).toBe(200);
    const items_json = await items_res.json();
    expect(items_json.focus_item_id).toBe(item_id);
    expect(items_json.items).toHaveLength(1);

    // Download streams original PC file
    const dl_res = await fetch(`${state.url}/file/${item_id}`);
    expect(dl_res.status).toBe(200);
    expect(await dl_res.text()).toBe('hello from windows pc');

    // Upload from phone streams directly to disk and registers on shelf
    const up_res = await fetch(`${state.url}/upload`, {
      method: 'POST',
      headers: {
        'X-Filename': encodeURIComponent('photo from phone.jpg'),
        'Content-Type': 'image/jpeg',
      },
      body: Buffer.from('fake-jpeg-payload'),
    });
    expect(up_res.status).toBe(201);
    const up_json = await up_res.json();
    expect(up_json.ok).toBe(true);
    expect(up_json.item).toMatchObject({
      kind: 'image',
      name: 'photo from phone.jpg',
      source: 'phone',
      managed: true,
    });
    expect(on_incoming).toHaveBeenCalledTimes(1);

    // Send note/link from phone to notch
    const note_res = await fetch(`${state.url}/text`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'https://example.com/physics-notes' }),
    });
    expect(note_res.status).toBe(201);
    expect(on_incoming).toHaveBeenCalledTimes(2);
    expect(shelf_svc.get_items()).toHaveLength(3);

    const stopped = await beam_svc.stop();
    expect(stopped.active).toBe(false);
    expect(stopped.url).toBe('');
  });
});

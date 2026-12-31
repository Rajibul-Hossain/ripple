import { describe, expect, it } from 'vitest';
import {
  diff_connectivity_event,
  normalize_connectivity,
} from '../../src/renderer/hooks/use_hardware.js';

describe('connectivity normalization', () => {
  it('sanitizes Wi-Fi, Ethernet, signal bounds, and Bluetooth device lists', () => {
    const wifi_state = normalize_connectivity({
      wifi: {
        connected: true,
        kind: 'wifi',
        ssid: '  RAJESH5G  ',
        signal: 140,
      },
      bt: {
        on: true,
        devices: [
          { name: '  Noise Buds N1 ', kind: 'audio', battery: 82.4 },
          { name: 'Logi Mouse', kind: 'input', battery: 150 },
          { name: '   ', kind: 'other', battery: 50 },
          null,
        ],
      },
    });

    expect(wifi_state).toEqual({
      ready: true,
      wifi: {
        connected: true,
        kind: 'wifi',
        ssid: 'RAJESH5G',
        signal: 100,
      },
      bt: {
        on: true,
        devices: [
          { name: 'Noise Buds N1', kind: 'audio', battery: 82 },
          { name: 'Logi Mouse', kind: 'input', battery: -1 },
        ],
      },
    });

    const eth_state = normalize_connectivity({
      wifi: { connected: true, kind: 'ethernet', ssid: 'Ethernet', signal: -5 },
      bt: { on: false, devices: [] },
    });

    expect(eth_state.wifi).toEqual({
      connected: true,
      kind: 'ethernet',
      ssid: 'Ethernet',
      signal: -1,
    });
  });
});

describe('diff_connectivity_event', () => {
  it('returns null before both snapshots are ready or when state is unchanged', () => {
    const unready = {
      ready: false,
      wifi: { connected: true, kind: 'wifi', ssid: '', signal: -1 },
      bt: { on: false, devices: [] },
    };
    const ready = normalize_connectivity({
      wifi: { connected: true, kind: 'wifi', ssid: 'Home5G', signal: 90 },
      bt: { on: true, devices: [] },
    });

    expect(diff_connectivity_event(unready, ready)).toBeNull();
    expect(diff_connectivity_event(ready, ready)).toBeNull();
  });

  it('detects Bluetooth connect/disconnect and Wi-Fi online/offline transitions', () => {
    const base = normalize_connectivity({
      wifi: { connected: true, kind: 'wifi', ssid: 'Home5G', signal: 92 },
      bt: { on: true, devices: [] },
    });

    const bt_joined = normalize_connectivity({
      wifi: { connected: true, kind: 'wifi', ssid: 'Home5G', signal: 92 },
      bt: {
        on: true,
        devices: [{ name: 'Noise Buds N1', kind: 'audio', battery: 80 }],
      },
    });

    expect(diff_connectivity_event(base, bt_joined)).toMatchObject({
      kind: 'bt_connected',
      label: 'Noise Buds N1',
      detail: '80%',
      tab_id: 'dashboard',
    });

    expect(diff_connectivity_event(bt_joined, base)).toMatchObject({
      kind: 'bt_disconnected',
      label: 'Noise Buds N1',
      detail: 'Disconnected',
      tab_id: 'dashboard',
    });

    const offline = normalize_connectivity({
      wifi: { connected: false, kind: 'none', ssid: '', signal: 0 },
      bt: { on: true, devices: [] },
    });

    expect(diff_connectivity_event(base, offline)).toMatchObject({
      kind: 'wifi_off',
      label: 'Offline',
      detail: 'Wi-Fi disconnected',
    });

    expect(diff_connectivity_event(offline, base)).toMatchObject({
      kind: 'wifi_on',
      label: 'Home5G',
      detail: '92%',
    });
  });
});

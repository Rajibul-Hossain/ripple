import { useEffect, useRef, useState } from 'react';

const initial_privacy = Object.freeze({
  cam: false,
  mic: false,
  cam_app: '',
  mic_app: '',
});

const initial_meter = Object.freeze({
  peak: 0,
  left: 0,
  right: 0,
});

const initial_connectivity = Object.freeze({
  ready: false,
  wifi: Object.freeze({
    connected: true,
    kind: 'wifi',
    ssid: '',
    signal: -1,
  }),
  bt: Object.freeze({
    on: false,
    devices: Object.freeze([]),
  }),
});

export function normalize_connectivity(payload) {
  const raw_wifi =
    payload?.wifi && typeof payload.wifi === 'object' ? payload.wifi : {};
  const raw_bt =
    payload?.bt && typeof payload.bt === 'object' ? payload.bt : {};

  const kind =
    raw_wifi.kind === 'ethernet' || raw_wifi.kind === 'wifi'
      ? raw_wifi.kind
      : 'none';
  const sig = Number(raw_wifi.signal);
  const devices = Array.isArray(raw_bt.devices)
    ? raw_bt.devices
        .filter((d) => d && typeof d.name === 'string' && d.name.trim())
        .map((d) => {
          const batt = Number(d.battery);
          return {
            name: d.name.trim(),
            kind:
              d.kind === 'audio' || d.kind === 'input' || d.kind === 'phone'
                ? d.kind
                : 'other',
            battery:
              Number.isFinite(batt) && batt >= 0 && batt <= 100
                ? Math.round(batt)
                : -1,
          };
        })
    : [];

  return {
    ready: true,
    wifi: {
      connected: Boolean(raw_wifi.connected),
      kind,
      ssid: typeof raw_wifi.ssid === 'string' ? raw_wifi.ssid.trim() : '',
      signal: Number.isFinite(sig)
        ? Math.max(-1, Math.min(100, Math.round(sig)))
        : -1,
    },
    bt: {
      on: Boolean(raw_bt.on),
      devices,
    },
  };
}

export function diff_connectivity_event(prev, next) {
  if (!prev?.ready || !next?.ready) return null;

  const prev_names = new Set(prev.bt.devices.map((d) => d.name.toLowerCase()));
  const next_names = new Set(next.bt.devices.map((d) => d.name.toLowerCase()));

  const added = next.bt.devices.find(
    (d) => !prev_names.has(d.name.toLowerCase()),
  );
  if (added) {
    return {
      kind: 'bt_connected',
      label: added.name,
      detail: added.battery >= 0 ? `${added.battery}%` : 'Connected',
      battery: added.battery,
      tab_id: 'dashboard',
    };
  }

  const removed = prev.bt.devices.find(
    (d) => !next_names.has(d.name.toLowerCase()),
  );
  if (removed) {
    return {
      kind: 'bt_disconnected',
      label: removed.name,
      detail: 'Disconnected',
      tab_id: 'dashboard',
    };
  }

  if (prev.wifi.connected && !next.wifi.connected) {
    return {
      kind: 'wifi_off',
      label: 'Offline',
      detail: 'Wi-Fi disconnected',
      tab_id: 'dashboard',
    };
  }

  if (!prev.wifi.connected && next.wifi.connected) {
    const label =
      next.wifi.ssid || (next.wifi.kind === 'ethernet' ? 'Ethernet' : 'Wi-Fi');
    const detail =
      next.wifi.kind === 'wifi' && next.wifi.signal >= 0
        ? `${next.wifi.signal}%`
        : 'Connected';
    return {
      kind: 'wifi_on',
      label,
      detail,
      tab_id: 'dashboard',
    };
  }

  return null;
}

export function use_hardware({
  media_playing = false,
  on_connectivity_event = null,
} = {}) {
  const [hw_hud, set_hw_hud] = useState(null);
  const [privacy, set_privacy] = useState(initial_privacy);
  const [connectivity, set_connectivity] = useState(initial_connectivity);
  const [audio_meter, set_audio_meter] = useState(initial_meter);

  const prev_conn_ref = useRef(null);
  const conn_cb_ref = useRef(on_connectivity_event);

  useEffect(() => {
    conn_cb_ref.current = on_connectivity_event;
  }, [on_connectivity_event]);

  useEffect(() => {
    let cancelled = false;

    const apply_privacy = (payload) => {
      if (cancelled || !payload || typeof payload !== 'object') return;
      set_privacy({
        cam: Boolean(payload.cam),
        mic: Boolean(payload.mic),
        cam_app: typeof payload.cam_app === 'string' ? payload.cam_app : '',
        mic_app: typeof payload.mic_app === 'string' ? payload.mic_app : '',
      });
    };

    const apply_connectivity = (payload, emit_diff) => {
      if (cancelled || !payload || typeof payload !== 'object') return;
      const next = normalize_connectivity(payload);
      const prev = prev_conn_ref.current;
      prev_conn_ref.current = next;
      set_connectivity(next);

      if (emit_diff && prev) {
        const evt = diff_connectivity_event(prev, next);
        if (evt) conn_cb_ref.current?.(evt);
      }
    };

    const unsub_hud = window.ripple?.on_hw_hud?.((payload) => {
      if (cancelled || !payload || typeof payload !== 'object') return;
      const val = Number(payload.value);
      const kind = payload.kind === 'brightness' ? 'brightness' : 'volume';
      const muted = kind === 'volume' && Boolean(payload.muted);
      const pct = Number.isFinite(val)
        ? Math.max(0, Math.min(100, Math.round(val)))
        : 0;
      set_hw_hud({
        kind,
        value: pct,
        muted,
        id: `${Date.now()}-${Math.random()}`,
      });
    });

    const unsub_priv = window.ripple?.on_privacy_state?.(apply_privacy);

    const unsub_conn = window.ripple?.on_connectivity_state?.((payload) => {
      apply_connectivity(payload, true);
    });

    const unsub_meter = window.ripple?.on_audio_meter?.((payload) => {
      if (cancelled || !payload || typeof payload !== 'object') return;
      set_audio_meter({
        peak: Number(payload.peak) || 0,
        left: Number(payload.left) || 0,
        right: Number(payload.right) || 0,
      });
    });

    window.ripple
      ?.get_connectivity_state?.()
      .then((payload) => {
        if (!prev_conn_ref.current && payload) {
          apply_connectivity(payload, false);
        }
      })
      .catch(() => {});

    window.ripple
      ?.get_privacy_state?.()
      .then((payload) => {
        if (payload) apply_privacy(payload);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      unsub_hud?.();
      unsub_priv?.();
      unsub_conn?.();
      unsub_meter?.();
    };
  }, []);

  useEffect(() => {
    window.ripple?.set_audio_meter?.(Boolean(media_playing));
    if (!media_playing) {
      set_audio_meter(initial_meter);
    }
  }, [media_playing]);

  return { hw_hud, privacy, connectivity, audio_meter };
}

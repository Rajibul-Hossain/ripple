import { useEffect, useState } from 'react';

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

export function use_hardware({ media_playing = false } = {}) {
  const [hw_hud, set_hw_hud] = useState(null);
  const [privacy, set_privacy] = useState(initial_privacy);
  const [audio_meter, set_audio_meter] = useState(initial_meter);

  useEffect(() => {
    const unsub_hud = window.ripple?.on_hw_hud?.((payload) => {
      if (!payload || typeof payload !== 'object') return;
      const val = Number(payload.value);
      const kind = payload.kind === 'brightness' ? 'brightness' : 'volume';
      const muted = !kind && Boolean(payload.muted);
      const pct = Number.isFinite(val)
        ? Math.max(0, Math.min(100, Math.round(val)))
        : 0;
      set_hw_hud({
        kind,
        value: pct,
        muted: payload.kind === 'brightness' ? false : muted,
        id: `${Date.now()}-${Math.random()}`,
      });
    });

    const unsub_priv = window.ripple?.on_privacy_state?.((payload) => {
      if (!payload || typeof payload !== 'object') return;
      set_privacy({
        cam: Boolean(payload.cam),
        mic: Boolean(payload.mic),
        cam_app: typeof payload.cam_app === 'string' ? payload.cam_app : '',
        mic_app: typeof payload.mic_app === 'string' ? payload.mic_app : '',
      });
    });

    const unsub_meter = window.ripple?.on_audio_meter?.((payload) => {
      if (!payload || typeof payload !== 'object') return;
      set_audio_meter({
        peak: Number(payload.peak) || 0,
        left: Number(payload.left) || 0,
        right: Number(payload.right) || 0,
      });
    });

    return () => {
      unsub_hud?.();
      unsub_priv?.();
      unsub_meter?.();
    };
  }, []);

  useEffect(() => {
    window.ripple?.set_audio_meter?.(Boolean(media_playing));
    if (!media_playing) {
      set_audio_meter(initial_meter);
    }
  }, [media_playing]);

  return { hw_hud, privacy, audio_meter };
}
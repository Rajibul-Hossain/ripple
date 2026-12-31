import { tabs } from '../../shared/constants.js';

export function tab_index_by_id(tab_id) {
  if (typeof tab_id !== 'string') return null;
  const idx = tabs.findIndex((t) => t.id === tab_id);
  return idx >= 0 ? idx : null;
}

export function is_spotify_source(app = '') {
  return typeof app === 'string' && /spotify/i.test(app);
}

export function resolve_pill_activity({
  alert_active = false,
  pill_event = null,
  hw_hud = null,
  ai_busy = false,
  timer = null,
  media = null,
  battery = null,
  peeked = false,
  standby_mode = false,
  large_standby = false,
} = {}) {
  const base_height = standby_mode && large_standby ? 46 : 36;
  const base_radius = Math.round(base_height / 2);
  const is_charging = Boolean(
    battery?.supported &&
    battery?.charging &&
    Number.isFinite(battery?.level) &&
    battery.level < 100,
  );
  const charging_glow = is_charging ? 'green_loop' : '';

  if (alert_active) {
    return {
      mode: 'alert',
      width: Math.max(288, standby_mode && large_standby ? 320 : 288),
      height: base_height,
      radius: base_radius,
      wake: true,
      glow: '',
      target_tab: null,
      payload: null,
    };
  }

  if (
    pill_event &&
    typeof pill_event.label === 'string' &&
    pill_event.label.trim()
  ) {
    const kind = typeof pill_event.kind === 'string' ? pill_event.kind : 'info';
    const is_full = kind === 'full_charge';
    const is_track = kind === 'track_peek';
    return {
      mode: 'toast',
      width: is_track ? 296 : is_full ? 284 : 268,
      height: base_height,
      radius: base_radius,
      wake: true,
      glow: is_full ? 'green_full' : charging_glow,
      target_tab: tab_index_by_id(pill_event.tab_id),
      payload: {
        label: pill_event.label.trim(),
        detail:
          typeof pill_event.detail === 'string' ? pill_event.detail.trim() : '',
        kind,
        level: Number.isFinite(pill_event.level) ? pill_event.level : null,
        art: typeof pill_event.art === 'string' ? pill_event.art : '',
        is_spotify: Boolean(pill_event.is_spotify),
        playing: Boolean(pill_event.playing),
      },
    };
  }

  if (
    hw_hud &&
    typeof hw_hud.value === 'number' &&
    Number.isFinite(hw_hud.value)
  ) {
    const is_bright = hw_hud.kind === 'brightness';
    return {
      mode: 'hw_hud',
      width: 248,
      height: base_height,
      radius: base_radius,
      wake: true,
      glow: charging_glow,
      target_tab: tab_index_by_id('dashboard'),
      payload: {
        kind: is_bright ? 'brightness' : 'volume',
        value: Math.max(0, Math.min(100, Math.round(hw_hud.value))),
        muted: !is_bright && Boolean(hw_hud.muted),
      },
    };
  }

  if (ai_busy) {
    return {
      mode: 'ai_busy',
      width: 224,
      height: base_height,
      radius: base_radius,
      wake: true,
      glow: charging_glow,
      target_tab: tab_index_by_id('ai'),
      payload: { label: 'Thinking...' },
    };
  }

  if (timer?.active && (timer.running || timer.finished)) {
    const is_done = Boolean(timer.finished);
    const width = is_done
      ? 256
      : peeked
        ? 252
        : standby_mode && large_standby
          ? 272
          : 220;
    return {
      mode: 'timer',
      width,
      height: base_height,
      radius: base_radius,
      wake: true,
      glow: is_done ? 'amber_loop' : charging_glow,
      target_tab: tab_index_by_id('timer'),
      payload: {
        mode: timer.mode || 'timer',
        label: timer.label || 'Timer',
        display: timer.display || '00:00',
        progress: Number.isFinite(timer.progress)
          ? Math.max(0, Math.min(100, timer.progress))
          : 0,
        accent: timer.accent || 'amber',
        running: Boolean(timer.running),
        finished: is_done,
      },
    };
  }

  if (media?.active && media?.playing) {
    const width = peeked ? 296 : standby_mode && large_standby ? 320 : 216;
    return {
      mode: 'media',
      width,
      height: base_height,
      radius: base_radius,
      wake: true,
      glow: charging_glow,
      target_tab: tab_index_by_id('media'),
      payload: {
        title: media.title || media.artist || 'Playing',
        artist: media.artist || '',
        art: media.art || media.artist_art || '',
        is_spotify: is_spotify_source(media.app),
        playing: true,
        show_title: Boolean(peeked),
      },
    };
  }

  if (peeked) {
    return {
      mode: 'peek',
      width: standby_mode && large_standby ? 320 : 288,
      height: base_height,
      radius: base_radius,
      wake: true,
      glow: charging_glow,
      target_tab: null,
      payload: null,
    };
  }

  if (is_charging) {
    return {
      mode: 'charging',
      width: standby_mode && large_standby ? 320 : 268,
      height: base_height,
      radius: base_radius,
      wake: true,
      glow: 'green_loop',
      target_tab: tab_index_by_id('dashboard'),
      payload: {
        kind: 'charging',
        label: 'Charging',
        detail: `${battery.level}%`,
        level: battery.level,
      },
    };
  }

  if (standby_mode) {
    return {
      mode: 'standby',
      width: large_standby ? 320 : 288,
      height: base_height,
      radius: base_radius,
      wake: false,
      glow: '',
      target_tab: null,
      payload: null,
    };
  }

  return {
    mode: 'idle',
    width: 144,
    height: 36,
    radius: 18,
    wake: false,
    glow: '',
    target_tab: null,
    payload: null,
  };
}

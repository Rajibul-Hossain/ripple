import { useCallback, useEffect, useRef, useState } from 'react';

export const empty_media = Object.freeze({
  active: false,
  playing: false,
  title: '',
  artist: '',
  album: '',
  app: '',
  art: '',
  artist_art: '',
});

const known_apps = [
  ['spotify', 'Spotify'],
  ['msedge', 'Edge'],
  ['chrome', 'Chrome'],
  ['firefox', 'Firefox'],
  ['brave', 'Brave'],
  ['vlc', 'VLC'],
  ['itunes', 'iTunes'],
  ['applemusic', 'Apple Music'],
  ['foobar', 'foobar2000'],
  ['youtube', 'YouTube'],
];

export function format_app_name(app_id) {
  if (typeof app_id !== 'string' || !app_id.trim()) return '';
  const lower = app_id.toLowerCase();
  for (const [needle, label] of known_apps) {
    if (lower.includes(needle)) return label;
  }

  const tail = app_id.includes('!') ? app_id.split('!').pop() : app_id;
  return tail
    .replace(/\.exe$/i, '')
    .trim()
    .slice(0, 24);
}

export function normalize_client_media(raw) {
  if (!raw || typeof raw !== 'object' || !raw.active) {
    return { ...empty_media };
  }
  return {
    active: true,
    playing: Boolean(raw.playing),
    title: typeof raw.title === 'string' ? raw.title : '',
    artist: typeof raw.artist === 'string' ? raw.artist : '',
    album: typeof raw.album === 'string' ? raw.album : '',
    app: typeof raw.app === 'string' ? raw.app : '',
    art: typeof raw.art === 'string' ? raw.art : '',
    artist_art: typeof raw.artist_art === 'string' ? raw.artist_art : '',
  };
}

export function get_poll_interval_ms({ expanded, active_tab, playing }) {
  if (expanded && active_tab === 0) return 1200;
  if (playing) return 1800;
  return 2500;
}

export async function fetch_media_safe(api) {
  if (!api?.get_media) return { ...empty_media };
  try {
    return normalize_client_media(await api.get_media());
  } catch {
    return { ...empty_media };
  }
}

export async function control_media_safe(api, action) {
  if (!api?.control_media) return { ...empty_media };
  try {
    return normalize_client_media(await api.control_media(action));
  } catch {
    return { ...empty_media };
  }
}

export function use_media({ expanded = false, active_tab = 1 } = {}) {
  const [media, set_media] = useState(() => ({ ...empty_media }));
  const [busy, set_busy] = useState(false);
  const req_seq = useRef(0);
  const polling = useRef(false);

  const poll_ms = get_poll_interval_ms({
    expanded,
    active_tab,
    playing: media.playing,
  });

  const refresh = useCallback(async () => {
    if (polling.current) return;
    polling.current = true;
    const seq = ++req_seq.current;

    const next = await fetch_media_safe(window.ripple);
    polling.current = false;

    if (seq !== req_seq.current) return;
    set_media((prev) => {
      if (
        prev.active === next.active &&
        prev.playing === next.playing &&
        prev.title === next.title &&
        prev.artist === next.artist &&
        prev.album === next.album &&
        prev.app === next.app &&
        prev.art === next.art &&
        prev.artist_art === next.artist_art
      ) {
        return prev;
      }
      return next;
    });
  }, []);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, poll_ms);
    return () => clearInterval(timer);
  }, [refresh, poll_ms]);

  const send_action = useCallback(async (action) => {
    const seq = ++req_seq.current;
    set_busy(true);
    if (action === 'play_pause') {
      set_media((prev) =>
        prev.active ? { ...prev, playing: !prev.playing } : prev,
      );
    }

    const next = await control_media_safe(window.ripple, action);
    if (seq === req_seq.current) {
      set_media(next);
      set_busy(false);
    }
  }, []);

  return {
    media,
    busy,
    app_label: format_app_name(media.app),
    play_pause: () => send_action('play_pause'),
    next_track: () => send_action('next'),
    prev_track: () => send_action('prev'),
    refresh,
  };
}

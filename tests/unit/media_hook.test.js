import { describe, expect, it, vi } from 'vitest';
import {
  control_media_safe,
  empty_media,
  fetch_media_safe,
  format_app_name,
  get_poll_interval_ms,
} from '../../src/renderer/hooks/use_media.js';

describe('format_app_name', () => {
  it('maps common Windows AUMIDs and executables to clean labels', () => {
    expect(
      format_app_name('SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify'),
    ).toBe('Spotify');
    expect(format_app_name('MSEdge')).toBe('Edge');
    expect(format_app_name('chrome.exe')).toBe('Chrome');
    expect(format_app_name('Vendor.CustomPlayer!MyPlayer')).toBe('MyPlayer');
    expect(format_app_name('')).toBe('');
  });
});

describe('get_poll_interval_ms', () => {
  it('polls fastest on Now Playing tab, medium while playing, slower when idle', () => {
    expect(
      get_poll_interval_ms({ expanded: true, active_tab: 0, playing: false }),
    ).toBe(1200);
    expect(
      get_poll_interval_ms({ expanded: false, active_tab: 1, playing: true }),
    ).toBe(1800);
    expect(
      get_poll_interval_ms({ expanded: false, active_tab: 1, playing: false }),
    ).toBe(2500);
  });
});

describe('media IPC wrappers', () => {
  it('normalizes fetched media state and handles failures safely', async () => {
    const api = {
      get_media: vi.fn().mockResolvedValue({
        active: true,
        playing: true,
        title: 'Shape of You',
        artist: 'Ed Sheeran',
      }),
      control_media: vi.fn().mockResolvedValue({
        active: true,
        playing: false,
        title: 'Shape of You',
        artist: 'Ed Sheeran',
      }),
    };

    expect(await fetch_media_safe(api)).toMatchObject({
      active: true,
      playing: true,
      title: 'Shape of You',
      artist: 'Ed Sheeran',
    });

    expect(await control_media_safe(api, 'play_pause')).toMatchObject({
      active: true,
      playing: false,
    });

    const failing = {
      get_media: vi.fn().mockRejectedValue(new Error('IPC error')),
      control_media: vi.fn().mockRejectedValue(new Error('IPC error')),
    };

    expect(await fetch_media_safe(failing)).toEqual(empty_media);
    expect(await control_media_safe(failing, 'next')).toEqual(empty_media);
  });
});

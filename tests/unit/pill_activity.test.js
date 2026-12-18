import { describe, expect, it } from 'vitest';
import {
  resolve_pill_activity,
  tab_index_by_id,
} from '../../src/renderer/utils/pill_activity.js';

describe('tab_index_by_id', () => {
  it('resolves valid tab ids to indices and returns null for unknown ids', () => {
    expect(tab_index_by_id('media')).toBe(0);
    expect(tab_index_by_id('ai')).toBe(4);
    expect(tab_index_by_id('tasks')).toBe(6);
    expect(tab_index_by_id('missing')).toBeNull();
  });
});

describe('resolve_pill_activity', () => {
  it('shows live media mode with equalizer width when music plays while collapsed', () => {
    const idle_media = resolve_pill_activity({
      media: {
        active: true,
        playing: true,
        title: 'Shape of You',
        artist: 'Ed Sheeran',
        art: '',
      },
      peeked: false,
    });

    expect(idle_media).toMatchObject({
      mode: 'media',
      width: 216,
      wake: true,
      glow: '',
      target_tab: 0,
      payload: { title: 'Shape of You', show_title: false, playing: true },
    });

    const peeked_media = resolve_pill_activity({
      media: {
        active: true,
        playing: true,
        title: 'Shape of You',
        artist: 'Ed Sheeran',
        art: '',
      },
      peeked: true,
    });

    expect(peeked_media).toMatchObject({
      mode: 'media',
      width: 296,
      payload: { title: 'Shape of You', show_title: true },
    });
  });

  it('keeps continuous green charging mode while plugged in below 100 percent', () => {
    const charging = resolve_pill_activity({
      battery: { supported: true, level: 68, charging: true },
    });

    expect(charging).toMatchObject({
      mode: 'charging',
      width: 268,
      wake: true,
      glow: 'green_loop',
      target_tab: 1,
      payload: {
        kind: 'charging',
        label: 'Charging',
        detail: '68%',
        level: 68,
      },
    });

    const at_full = resolve_pill_activity({
      battery: { supported: true, level: 100, charging: true },
    });
    expect(at_full.mode).toBe('idle');
    expect(at_full.glow).toBe('');
    expect(at_full.wake).toBe(false);
  });

  it('keeps green_loop aura on media while charging below 100 and clears at 100', () => {
    const media = { active: true, playing: true, title: 'Shape of You' };

    const charging_media = resolve_pill_activity({
      media,
      battery: { supported: true, level: 82, charging: true },
    });
    expect(charging_media.mode).toBe('media');
    expect(charging_media.glow).toBe('green_loop');

    const full_media = resolve_pill_activity({
      media,
      battery: { supported: true, level: 100, charging: true },
    });
    expect(full_media.mode).toBe('media');
    expect(full_media.glow).toBe('');
  });

  it('drops back to idle or standby when media is paused and not charging', () => {
    const paused = resolve_pill_activity({
      media: { active: true, playing: false, title: 'Shape of You' },
      standby_mode: false,
    });
    expect(paused.mode).toBe('idle');
    expect(paused.wake).toBe(false);

    const paused_standby = resolve_pill_activity({
      media: { active: true, playing: false, title: 'Shape of You' },
      standby_mode: true,
      large_standby: true,
    });
    expect(paused_standby.mode).toBe('standby');
    expect(paused_standby.width).toBe(320);
    expect(paused_standby.height).toBe(46);
  });

  it('renders one-shot full_charge burst with green_full glow and 284px width', () => {
    const full = resolve_pill_activity({
      pill_event: {
        kind: 'full_charge',
        label: 'Fully Charged',
        detail: '100%',
        level: 100,
        tab_id: 'dashboard',
      },
      battery: { supported: true, level: 100, charging: true },
    });

    expect(full).toMatchObject({
      mode: 'toast',
      width: 284,
      wake: true,
      glow: 'green_full',
      target_tab: 1,
      payload: { kind: 'full_charge', label: 'Fully Charged', level: 100 },
    });
  });

  it('enforces priority order: alert > toast > ai_busy > media > peek > charging > standby > idle', () => {
    const media = { active: true, playing: true, title: 'Track' };
    const battery = { supported: true, level: 55, charging: true };
    const toast = {
      label: 'Copied',
      detail: 'npm test',
      tab_id: 'clipboard',
      kind: 'clipboard',
    };

    expect(
      resolve_pill_activity({
        alert_active: true,
        pill_event: toast,
        ai_busy: true,
        media,
        battery,
      }).mode,
    ).toBe('alert');

    const toast_res = resolve_pill_activity({
      pill_event: toast,
      ai_busy: true,
      media,
      battery,
    });
    expect(toast_res.mode).toBe('toast');
    expect(toast_res.glow).toBe('green_loop');
    expect(toast_res.target_tab).toBe(5);

    const ai_res = resolve_pill_activity({ ai_busy: true, media, battery });
    expect(ai_res.mode).toBe('ai_busy');
    expect(ai_res.target_tab).toBe(4);
  });
  it('preserves art, spotify flag, and playing state on track_peek toasts', () => {
    const peek = resolve_pill_activity({
      pill_event: {
        kind: 'track_peek',
        label: 'Photograph',
        detail: 'Ed Sheeran',
        art: 'data:image/png;base64,abc',
        is_spotify: true,
        playing: true,
        tab_id: 'media',
      },
    });

    expect(peek).toMatchObject({
      mode: 'toast',
      width: 296,
      wake: true,
      target_tab: 0,
      payload: {
        kind: 'track_peek',
        label: 'Photograph',
        detail: 'Ed Sheeran',
        art: 'data:image/png;base64,abc',
        is_spotify: true,
        playing: true,
      },
    });
  });
});

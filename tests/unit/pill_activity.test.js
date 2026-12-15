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

  it('drops back to idle or standby when media is paused', () => {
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

  it('enables green border glow and widened pill for charging and full_charge events', () => {
    const charging = resolve_pill_activity({
      pill_event: {
        kind: 'charging',
        label: 'Charging',
        detail: '64%',
        level: 64,
        tab_id: 'dashboard',
      },
    });
    expect(charging).toMatchObject({
      mode: 'toast',
      width: 268,
      wake: true,
      glow: 'green',
      target_tab: 1,
      payload: { kind: 'charging', label: 'Charging', level: 64 },
    });

    const full = resolve_pill_activity({
      pill_event: {
        kind: 'full_charge',
        label: 'Fully Charged',
        detail: '100%',
        level: 100,
        tab_id: 'dashboard',
      },
    });
    expect(full).toMatchObject({
      mode: 'toast',
      width: 284,
      wake: true,
      glow: 'green',
      target_tab: 1,
      payload: { kind: 'full_charge', label: 'Fully Charged', level: 100 },
    });
  });

  it('enforces priority order: alert > toast > ai_busy > media > peek > standby > idle', () => {
    const media = { active: true, playing: true, title: 'Track' };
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
      }).mode,
    ).toBe('alert');

    const toast_res = resolve_pill_activity({
      pill_event: toast,
      ai_busy: true,
      media,
    });
    expect(toast_res.mode).toBe('toast');
    expect(toast_res.glow).toBe('');
    expect(toast_res.target_tab).toBe(5);

    const ai_res = resolve_pill_activity({ ai_busy: true, media });
    expect(ai_res.mode).toBe('ai_busy');
    expect(ai_res.target_tab).toBe(4);
  });
});

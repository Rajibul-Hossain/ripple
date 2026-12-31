import { beforeEach, describe, expect, it } from 'vitest';
import {
  format_countdown,
  format_stopwatch,
  get_timer_pill_state,
  pomo_durations_ms,
  use_timer_store,
} from '../../src/renderer/store/use_timer_store.js';
import { resolve_pill_activity } from '../../src/renderer/utils/pill_activity.js';

function reset_store() {
  use_timer_store.setState({
    mode: 'timer',
    running: false,
    finished: false,
    sound_enabled: true,
    timer_duration_ms: 15 * 60 * 1000,
    timer_remaining_ms: 15 * 60 * 1000,
    pomo_phase: 'focus',
    pomo_cycle: 1,
    pomo_remaining_ms: pomo_durations_ms.focus,
    sw_elapsed_ms: 0,
    sw_laps: [],
    anchor_ms: 0,
    base_ms: 0,
  });
}

describe('timer formatters', () => {
  it('formats countdowns across seconds, minutes, and hours', () => {
    expect(format_countdown(0)).toBe('00:00');
    expect(format_countdown(500)).toBe('00:01');
    expect(format_countdown(90 * 1000)).toBe('01:30');
    expect(format_countdown(3661 * 1000)).toBe('1:01:01');
  });

  it('formats stopwatch centiseconds and compact badge', () => {
    const res = format_stopwatch(125430);
    expect(res.main).toBe('02:05');
    expect(res.centis).toBe('43');
    expect(res.compact).toBe('02:05.4');
  });
});

describe('use_timer_store', () => {
  beforeEach(reset_store);

  it('ticks countdown monotonically without drift and fires completion', () => {
    const store = use_timer_store.getState();
    store.set_timer_seconds(10);
    store.start(1000);

    expect(use_timer_store.getState().tick(4000)).toEqual({ completed: false });
    expect(use_timer_store.getState().timer_remaining_ms).toBe(7000);

    use_timer_store.getState().pause(6000);
    expect(use_timer_store.getState().running).toBe(false);
    expect(use_timer_store.getState().timer_remaining_ms).toBe(5000);

    use_timer_store.getState().start(20000);
    const done = use_timer_store.getState().tick(25000);
    expect(done.completed).toBe(true);
    expect(done.kind).toBe('timer');
    expect(use_timer_store.getState().finished).toBe(true);
    expect(use_timer_store.getState().running).toBe(false);
  });

  it('cycles pomodoro across 4 focus rounds into long break', () => {
    use_timer_store.getState().set_mode('pomodoro');

    for (let round = 1; round <= 3; round += 1) {
      expect(use_timer_store.getState().pomo_phase).toBe('focus');
      expect(use_timer_store.getState().pomo_cycle).toBe(round);
      use_timer_store.getState().advance_pomo_phase(false);
      expect(use_timer_store.getState().pomo_phase).toBe('short_break');
      use_timer_store.getState().advance_pomo_phase(false);
    }

    expect(use_timer_store.getState().pomo_phase).toBe('focus');
    expect(use_timer_store.getState().pomo_cycle).toBe(4);
    use_timer_store.getState().advance_pomo_phase(false);
    expect(use_timer_store.getState().pomo_phase).toBe('long_break');
    use_timer_store.getState().advance_pomo_phase(false);
    expect(use_timer_store.getState().pomo_phase).toBe('focus');
    expect(use_timer_store.getState().pomo_cycle).toBe(1);
  });

  it('records stopwatch laps with accurate split deltas', () => {
    const store = use_timer_store.getState();
    store.set_mode('stopwatch');
    store.start(1000);

    use_timer_store.getState().record_lap(3500);
    use_timer_store.getState().record_lap(7000);

    const laps = use_timer_store.getState().sw_laps;
    expect(laps).toHaveLength(2);
    expect(laps[0]).toMatchObject({ index: 2, split_ms: 3500, total_ms: 6000 });
    expect(laps[1]).toMatchObject({ index: 1, split_ms: 2500, total_ms: 2500 });
  });

  it('resolves collapsed pill priority for running and completed timers', () => {
    use_timer_store.getState().set_timer_seconds(60);
    use_timer_store.getState().start(1000);
    use_timer_store.getState().tick(11000);

    const pill = get_timer_pill_state(use_timer_store.getState());
    expect(pill).toMatchObject({
      active: true,
      running: true,
      display: '00:50',
    });

    const act = resolve_pill_activity({
      timer: pill,
      media: { active: true, playing: true, title: 'Track' },
    });
    expect(act.mode).toBe('timer');

    const hud_act = resolve_pill_activity({
      timer: pill,
      hw_hud: { kind: 'volume', value: 64, muted: false },
    });
    expect(hud_act.mode).toBe('hw_hud');

    use_timer_store.getState().tick(62000);
    const done_pill = get_timer_pill_state(use_timer_store.getState());
    const done_act = resolve_pill_activity({ timer: done_pill });
    expect(done_act.mode).toBe('timer');
    expect(done_act.glow).toBe('amber_loop');
  });
});

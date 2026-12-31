import { create } from 'zustand';

export const timer_presets_sec = Object.freeze([
  60,
  5 * 60,
  10 * 60,
  15 * 60,
  25 * 60,
  45 * 60,
]);

export const pomo_durations_ms = Object.freeze({
  focus: 25 * 60 * 1000,
  short_break: 5 * 60 * 1000,
  long_break: 15 * 60 * 1000,
});

const max_timer_ms = 99 * 60 * 1000 + 59 * 1000;
const max_laps = 40;

export function format_countdown(ms) {
  const safe = Math.max(0, Number.isFinite(ms) ? ms : 0);
  const total_sec = safe === 0 ? 0 : Math.ceil(safe / 1000);
  const hrs = Math.floor(total_sec / 3600);
  const mins = Math.floor((total_sec % 3600) / 60);
  const secs = total_sec % 60;

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function format_stopwatch(ms) {
  const safe = Math.max(0, Number.isFinite(ms) ? ms : 0);
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const centis = Math.floor((safe % 1000) / 10);

  return {
    main: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    centis: String(centis).padStart(2, '0'),
    compact: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(Math.floor(centis / 10))}`,
  };
}

export function get_pomo_phase_label(phase) {
  if (phase === 'short_break') return 'Short Break';
  if (phase === 'long_break') return 'Long Break';
  return 'Focus';
}

export function get_timer_pill_state(state) {
  if (!state) return null;

  if (state.mode === 'stopwatch') {
    if (!state.running && state.sw_elapsed_ms <= 0) return null;
    if (!state.running) return null;
    const sw = format_stopwatch(state.sw_elapsed_ms);
    return {
      active: true,
      running: true,
      finished: false,
      mode: 'stopwatch',
      label: 'Stopwatch',
      display: sw.compact,
      progress: ((state.sw_elapsed_ms % 60000) / 60000) * 100,
      accent: 'sky',
    };
  }

  if (state.mode === 'pomodoro') {
    if (!state.running && !state.finished) return null;
    const total =
      pomo_durations_ms[state.pomo_phase] || pomo_durations_ms.focus;
    const remaining = Math.max(0, state.pomo_remaining_ms);
    const is_break = state.pomo_phase !== 'focus';
    return {
      active: true,
      running: state.running,
      finished: state.finished,
      mode: 'pomodoro',
      label: state.finished
        ? `${get_pomo_phase_label(state.pomo_phase)} Done`
        : `${get_pomo_phase_label(state.pomo_phase)} ${state.pomo_cycle}/4`,
      display: state.finished ? '00:00' : format_countdown(remaining),
      progress:
        total > 0 ? Math.max(0, Math.min(100, (remaining / total) * 100)) : 0,
      accent: is_break ? 'emerald' : 'rose',
    };
  }

  if (!state.running && !state.finished) return null;
  const total = Math.max(1000, state.timer_duration_ms);
  const remaining = Math.max(0, state.timer_remaining_ms);

  return {
    active: true,
    running: state.running,
    finished: state.finished,
    mode: 'timer',
    label: state.finished ? 'Time Up' : 'Timer',
    display: state.finished ? '00:00' : format_countdown(remaining),
    progress: Math.max(0, Math.min(100, (remaining / total) * 100)),
    accent: state.finished ? 'amber' : 'amber',
  };
}

function get_current_remaining(state) {
  if (state.mode === 'pomodoro') return state.pomo_remaining_ms;
  return state.timer_remaining_ms;
}

export const use_timer_store = create((set, get) => ({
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

  set_mode: (next_mode) => {
    if (
      next_mode !== 'timer' &&
      next_mode !== 'pomodoro' &&
      next_mode !== 'stopwatch'
    ) {
      return;
    }
    const st = get();
    if (st.mode === next_mode) return;
    set({
      mode: next_mode,
      running: false,
      finished: false,
      anchor_ms: 0,
      base_ms: 0,
    });
  },

  set_sound_enabled: (enabled) => set({ sound_enabled: Boolean(enabled) }),

  set_timer_seconds: (seconds) => {
    const clamped_sec = Math.max(
      1,
      Math.min(
        Math.floor(max_timer_ms / 1000),
        Math.round(Number(seconds) || 0),
      ),
    );
    const ms = clamped_sec * 1000;
    set({
      mode: 'timer',
      running: false,
      finished: false,
      timer_duration_ms: ms,
      timer_remaining_ms: ms,
      anchor_ms: 0,
      base_ms: 0,
    });
  },

  nudge_timer: (delta_sec, now = Date.now()) => {
    const st = get();
    if (st.mode === 'stopwatch') return;
    const delta_ms = Math.round(Number(delta_sec) || 0) * 1000;
    if (delta_ms === 0) return;

    if (st.mode === 'pomodoro') {
      const base = st.running
        ? Math.max(0, st.base_ms - Math.max(0, now - st.anchor_ms))
        : st.pomo_remaining_ms;
      const next = Math.max(1000, Math.min(max_timer_ms, base + delta_ms));
      set({
        pomo_remaining_ms: next,
        finished: false,
        anchor_ms: st.running ? now : 0,
        base_ms: st.running ? next : 0,
      });
      return;
    }

    const base = st.running
      ? Math.max(0, st.base_ms - Math.max(0, now - st.anchor_ms))
      : st.timer_remaining_ms;
    const next = Math.max(1000, Math.min(max_timer_ms, base + delta_ms));
    const next_total = Math.max(st.timer_duration_ms, next);
    set({
      timer_duration_ms: next_total,
      timer_remaining_ms: next,
      finished: false,
      anchor_ms: st.running ? now : 0,
      base_ms: st.running ? next : 0,
    });
  },

  set_pomo_phase: (phase) => {
    if (
      phase !== 'focus' &&
      phase !== 'short_break' &&
      phase !== 'long_break'
    ) {
      return;
    }
    set({
      mode: 'pomodoro',
      running: false,
      finished: false,
      pomo_phase: phase,
      pomo_remaining_ms: pomo_durations_ms[phase],
      anchor_ms: 0,
      base_ms: 0,
    });
  },

  advance_pomo_phase: (auto_start = false, now = Date.now()) => {
    const st = get();
    let next_phase = 'focus';
    let next_cycle = st.pomo_cycle;

    if (st.pomo_phase === 'focus') {
      next_phase = st.pomo_cycle >= 4 ? 'long_break' : 'short_break';
    } else if (st.pomo_phase === 'long_break') {
      next_phase = 'focus';
      next_cycle = 1;
    } else {
      next_phase = 'focus';
      next_cycle = Math.min(4, st.pomo_cycle + 1);
    }

    const next_ms = pomo_durations_ms[next_phase];
    set({
      mode: 'pomodoro',
      pomo_phase: next_phase,
      pomo_cycle: next_cycle,
      pomo_remaining_ms: next_ms,
      running: Boolean(auto_start),
      finished: false,
      anchor_ms: auto_start ? now : 0,
      base_ms: auto_start ? next_ms : 0,
    });
  },

  start: (now = Date.now()) => {
    const st = get();
    if (st.running) return;

    if (st.mode === 'stopwatch') {
      set({
        running: true,
        finished: false,
        anchor_ms: now,
        base_ms: st.sw_elapsed_ms,
      });
      return;
    }

    let start_ms = get_current_remaining(st);
    if (start_ms <= 0) {
      start_ms =
        st.mode === 'pomodoro'
          ? pomo_durations_ms[st.pomo_phase]
          : st.timer_duration_ms;
    }

    if (st.mode === 'pomodoro') {
      set({
        running: true,
        finished: false,
        pomo_remaining_ms: start_ms,
        anchor_ms: now,
        base_ms: start_ms,
      });
      return;
    }

    set({
      running: true,
      finished: false,
      timer_remaining_ms: start_ms,
      anchor_ms: now,
      base_ms: start_ms,
    });
  },

  pause: (now = Date.now()) => {
    const st = get();
    if (!st.running) return;
    const elapsed = Math.max(0, now - st.anchor_ms);

    if (st.mode === 'stopwatch') {
      set({
        running: false,
        sw_elapsed_ms: st.base_ms + elapsed,
        anchor_ms: 0,
        base_ms: 0,
      });
      return;
    }

    const left = Math.max(0, st.base_ms - elapsed);
    if (st.mode === 'pomodoro') {
      set({
        running: false,
        pomo_remaining_ms: left,
        anchor_ms: 0,
        base_ms: 0,
      });
      return;
    }

    set({
      running: false,
      timer_remaining_ms: left,
      anchor_ms: 0,
      base_ms: 0,
    });
  },

  toggle_running: (now = Date.now()) => {
    const st = get();
    if (st.running) {
      st.pause(now);
    } else {
      st.start(now);
    }
  },

  reset: () => {
    const st = get();
    if (st.mode === 'stopwatch') {
      set({
        running: false,
        finished: false,
        sw_elapsed_ms: 0,
        sw_laps: [],
        anchor_ms: 0,
        base_ms: 0,
      });
      return;
    }

    if (st.mode === 'pomodoro') {
      set({
        running: false,
        finished: false,
        pomo_remaining_ms: pomo_durations_ms[st.pomo_phase],
        anchor_ms: 0,
        base_ms: 0,
      });
      return;
    }

    set({
      running: false,
      finished: false,
      timer_remaining_ms: st.timer_duration_ms,
      anchor_ms: 0,
      base_ms: 0,
    });
  },

  dismiss_finished: () => {
    const st = get();
    if (!st.finished) return;
    if (st.mode === 'pomodoro') {
      st.advance_pomo_phase(false);
      return;
    }
    set({
      finished: false,
      timer_remaining_ms: st.timer_duration_ms,
    });
  },

  record_lap: (now = Date.now()) => {
    const st = get();
    if (st.mode !== 'stopwatch') return;
    const total = st.running
      ? st.base_ms + Math.max(0, now - st.anchor_ms)
      : st.sw_elapsed_ms;
    if (total <= 0) return;

    const prev_total = st.sw_laps[0]?.total_ms ?? 0;
    const split = Math.max(0, total - prev_total);
    const next_index = (st.sw_laps[0]?.index ?? 0) + 1;
    const next_lap = {
      id: `${next_index}-${total}`,
      index: next_index,
      split_ms: split,
      total_ms: total,
    };

    set({
      sw_elapsed_ms: total,
      sw_laps: [next_lap, ...st.sw_laps].slice(0, max_laps),
    });
  },

  tick: (now = Date.now()) => {
    const st = get();
    if (!st.running) return { completed: false };

    const elapsed = Math.max(0, now - st.anchor_ms);

    if (st.mode === 'stopwatch') {
      const next_elapsed = st.base_ms + elapsed;
      if (next_elapsed !== st.sw_elapsed_ms) {
        set({ sw_elapsed_ms: next_elapsed });
      }
      return { completed: false };
    }

    const left = Math.max(0, st.base_ms - elapsed);

    if (left <= 0) {
      if (st.mode === 'pomodoro') {
        set({
          running: false,
          finished: true,
          pomo_remaining_ms: 0,
          anchor_ms: 0,
          base_ms: 0,
        });
        return {
          completed: true,
          kind: st.pomo_phase === 'focus' ? 'focus' : 'break',
          label: `${get_pomo_phase_label(st.pomo_phase)} Complete`,
          detail:
            st.pomo_phase === 'focus'
              ? `Cycle ${st.pomo_cycle}/4 finished`
              : 'Ready for next focus block',
        };
      }

      set({
        running: false,
        finished: true,
        timer_remaining_ms: 0,
        anchor_ms: 0,
        base_ms: 0,
      });
      return {
        completed: true,
        kind: 'timer',
        label: 'Timer Complete',
        detail: `${format_countdown(st.timer_duration_ms)} elapsed`,
      };
    }

    if (st.mode === 'pomodoro') {
      if (left !== st.pomo_remaining_ms) {
        set({ pomo_remaining_ms: left });
      }
    } else if (left !== st.timer_remaining_ms) {
      set({ timer_remaining_ms: left });
    }

    return { completed: false };
  },
}));

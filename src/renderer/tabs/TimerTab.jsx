import { useMemo, useState } from 'react';
import {
  format_countdown,
  format_stopwatch,
  get_pomo_phase_label,
  pomo_durations_ms,
  timer_presets_sec,
  use_timer_store,
} from '../store/use_timer_store.js';
import '../styles/timer.css';

const mode_items = [
  { id: 'timer', label: 'Timer' },
  { id: 'pomodoro', label: 'Focus' },
  { id: 'stopwatch', label: 'Stopwatch' },
];

const pomo_phases = [
  {
    id: 'focus',
    label: 'Focus',
    mins: Math.round(pomo_durations_ms.focus / 60000),
  },
  {
    id: 'short_break',
    label: 'Short',
    mins: Math.round(pomo_durations_ms.short_break / 60000),
  },
  {
    id: 'long_break',
    label: 'Long',
    mins: Math.round(pomo_durations_ms.long_break / 60000),
  },
];

const ring_radius = 51;
const ring_circumference = 2 * Math.PI * ring_radius;

function PlayIcon({ size = 12 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M7 4.8v14.4a1 1 0 0 0 1.52.85l11.6-7.2a1 1 0 0 0 0-1.7L8.52 3.95A1 1 0 0 0 7 4.8Z" />
    </svg>
  );
}

function PauseIcon({ size = 12 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <rect x="6" y="4.5" width="4.4" height="15" rx="1.4" />
      <rect x="13.6" y="4.5" width="4.4" height="15" rx="1.4" />
    </svg>
  );
}

function ResetIcon({ size = 13 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 8.8"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4.5 4.5v4.3h4.3"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SkipIcon({ size = 13 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M5.5 6.2v11.6a.9.9 0 0 0 1.4.74l8.3-5.8a.9.9 0 0 0 0-1.48L6.9 5.46a.9.9 0 0 0-1.4.74Z" />
      <rect x="16.8" y="5.5" width="2.4" height="13" rx="1" />
    </svg>
  );
}

function FlagIcon({ size = 12 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M6 20V5m0 0h10.5l-2.4 4.2L16.5 13H6"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function SoundIcon({ enabled, size = 13 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M11 5.5 6.8 9H3.8v6h3L11 18.5v-13Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {enabled ? (
        <path
          d="M15.4 9.1a4.2 4.2 0 0 1 0 5.8M18.1 6.7a7.6 7.6 0 0 1 0 10.6"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="m16 9.5 4.8 5m0-5-4.8 5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

function format_preset(sec) {
  return sec >= 60 ? `${Math.round(sec / 60)}m` : `${sec}s`;
}

function get_accent_key(mode, pomo_phase) {
  if (mode === 'stopwatch') return 'sky';
  if (mode === 'pomodoro') {
    return pomo_phase === 'focus' ? 'rose' : 'emerald';
  }
  return 'amber';
}

export default function TimerTab() {
  const mode = use_timer_store((s) => s.mode);
  const running = use_timer_store((s) => s.running);
  const finished = use_timer_store((s) => s.finished);
  const sound_enabled = use_timer_store((s) => s.sound_enabled);

  const timer_duration_ms = use_timer_store((s) => s.timer_duration_ms);
  const timer_remaining_ms = use_timer_store((s) => s.timer_remaining_ms);

  const pomo_phase = use_timer_store((s) => s.pomo_phase);
  const pomo_cycle = use_timer_store((s) => s.pomo_cycle);
  const pomo_remaining_ms = use_timer_store((s) => s.pomo_remaining_ms);

  const sw_elapsed_ms = use_timer_store((s) => s.sw_elapsed_ms);
  const sw_laps = use_timer_store((s) => s.sw_laps);

  const set_mode = use_timer_store((s) => s.set_mode);
  const set_sound_enabled = use_timer_store((s) => s.set_sound_enabled);
  const set_timer_seconds = use_timer_store((s) => s.set_timer_seconds);
  const nudge_timer = use_timer_store((s) => s.nudge_timer);
  const set_pomo_phase = use_timer_store((s) => s.set_pomo_phase);
  const advance_pomo_phase = use_timer_store((s) => s.advance_pomo_phase);
  const toggle_running = use_timer_store((s) => s.toggle_running);
  const reset = use_timer_store((s) => s.reset);
  const dismiss_finished = use_timer_store((s) => s.dismiss_finished);
  const record_lap = use_timer_store((s) => s.record_lap);

  const [custom_mins, set_custom_mins] = useState('');

  const mode_idx = Math.max(
    0,
    mode_items.findIndex((item) => item.id === mode),
  );
  const accent_key = get_accent_key(mode, pomo_phase);

  const lap_bounds = useMemo(() => {
    if (sw_laps.length < 2) return { best: -1, worst: -1 };
    let best = Infinity;
    let worst = -Infinity;
    for (const lap of sw_laps) {
      if (lap.split_ms < best) best = lap.split_ms;
      if (lap.split_ms > worst) worst = lap.split_ms;
    }
    if (best === worst) return { best: -1, worst: -1 };
    return { best, worst };
  }, [sw_laps]);

  const sw_display = format_stopwatch(sw_elapsed_ms);
  const sw_wrap_near_zero =
    mode === 'stopwatch' && running && sw_elapsed_ms % 60000 < 150;

  let progress_ratio = 0;
  let main_text = '';
  let sub_text = '';
  let ring_compact = false;

  if (mode === 'stopwatch') {
    progress_ratio = (sw_elapsed_ms % 60000) / 60000;
    main_text = sw_display.main;
    sub_text =
      sw_laps.length > 0
        ? `Lap ${sw_laps[0].index}`
        : running
          ? 'Running'
          : sw_elapsed_ms > 0
            ? 'Paused'
            : 'Ready';
  } else if (mode === 'pomodoro') {
    const total = pomo_durations_ms[pomo_phase] || pomo_durations_ms.focus;
    progress_ratio = finished
      ? 1
      : total > 0
        ? Math.max(0, Math.min(1, pomo_remaining_ms / total))
        : 0;
    main_text = finished ? '00:00' : format_countdown(pomo_remaining_ms);
    sub_text = finished
      ? 'Done'
      : running
        ? `${get_pomo_phase_label(pomo_phase)} · ${pomo_cycle}/4`
        : `${get_pomo_phase_label(pomo_phase)}`;
  } else {
    const total = Math.max(1000, timer_duration_ms);
    progress_ratio = finished
      ? 1
      : Math.max(0, Math.min(1, timer_remaining_ms / total));
    main_text = finished ? '00:00' : format_countdown(timer_remaining_ms);
    ring_compact = main_text.length >= 7;
    sub_text = finished
      ? 'Time up'
      : running
        ? 'Counting'
        : timer_remaining_ms < timer_duration_ms
          ? 'Paused'
          : 'Ready';
  }

  const dash_offset = ring_circumference * (1 - progress_ratio);

  const can_reset =
    mode === 'stopwatch'
      ? sw_elapsed_ms > 0 || sw_laps.length > 0
      : mode === 'pomodoro'
        ? running ||
          finished ||
          pomo_remaining_ms !== pomo_durations_ms[pomo_phase]
        : running || finished || timer_remaining_ms !== timer_duration_ms;

  const submit_custom_mins = (e) => {
    e.preventDefault();
    const parsed = Number(custom_mins.trim());
    if (!Number.isFinite(parsed) || parsed <= 0) {
      set_custom_mins('');
      return;
    }
    set_timer_seconds(parsed * 60);
    set_custom_mins('');
    e.currentTarget.querySelector('input')?.blur();
  };

  const handle_ring_click = () => {
    if (finished) {
      dismiss_finished();
      return;
    }
    toggle_running();
  };

  const ring_classes = [
    'timer_ring_btn',
    running ? 'is_running' : '',
    finished ? 'is_finished' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const arc_classes = [
    'timer_ring_arc',
    mode === 'stopwatch' && running ? 'is_linear_fast' : '',
    sw_wrap_near_zero ? 'is_instant' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`timer_wrap accent_${accent_key}`}>
      <div className="timer_head">
        <div
          className="timer_mode_tabs"
          role="tablist"
          aria-label="Timer mode"
          style={{ '--mode-idx': mode_idx }}
          data-no-swipe="true"
        >
          <span className="timer_mode_thumb" aria-hidden="true" />
          {mode_items.map((item) => {
            const active = item.id === mode;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`timer_mode_btn${active ? ' is_active' : ''}`}
                onClick={() => set_mode(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="timer_head_actions" data-no-swipe="true">
          <button
            type="button"
            className={`timer_icon_btn${sound_enabled ? ' is_on' : ''}`}
            aria-label={
              sound_enabled
                ? 'Mute completion chime'
                : 'Enable completion chime'
            }
            title={sound_enabled ? 'Chime on' : 'Chime muted'}
            onClick={() => set_sound_enabled(!sound_enabled)}
          >
            <SoundIcon enabled={sound_enabled} />
          </button>
        </div>
      </div>

      <div className="timer_body">
        <div className="timer_ring_col" data-no-swipe="true">
          <button
            type="button"
            className={ring_classes}
            aria-label={
              finished
                ? 'Dismiss completed timer'
                : running
                  ? 'Pause timer'
                  : 'Start timer'
            }
            title={
              finished
                ? 'Dismiss'
                : running
                  ? 'Click to pause'
                  : 'Click to start'
            }
            onClick={handle_ring_click}
          >
            <svg
              className="timer_ring_svg"
              viewBox="0 0 120 120"
              aria-hidden="true"
            >
              <circle
                className="timer_ring_track"
                cx="60"
                cy="60"
                r={ring_radius}
              />
              <circle
                className={arc_classes}
                cx="60"
                cy="60"
                r={ring_radius}
                strokeDasharray={ring_circumference}
                strokeDashoffset={dash_offset}
              />
            </svg>
            <div className="timer_ring_readout">
              <div
                className={`timer_ring_digits${ring_compact ? ' is_compact' : ''}`}
              >
                <span>{main_text}</span>
                {mode === 'stopwatch' && (
                  <span className="timer_ring_centis">
                    .{sw_display.centis}
                  </span>
                )}
              </div>
              <span className="timer_ring_sub">{sub_text}</span>
            </div>
          </button>
        </div>

        <div className="timer_right" data-no-swipe="true">
          {mode === 'timer' && (
            <>
              <div className="timer_presets">
                {timer_presets_sec.map((sec) => {
                  const selected =
                    !running &&
                    !finished &&
                    timer_duration_ms === sec * 1000 &&
                    timer_remaining_ms === sec * 1000;
                  return (
                    <button
                      key={sec}
                      type="button"
                      className={`timer_preset_chip${selected ? ' is_active' : ''}`}
                      onClick={() => set_timer_seconds(sec)}
                    >
                      {format_preset(sec)}
                    </button>
                  );
                })}
              </div>

              <div className="timer_adjust_row">
                <button
                  type="button"
                  className="timer_nudge_btn"
                  onClick={() => nudge_timer(-60)}
                >
                  -1m
                </button>
                <button
                  type="button"
                  className="timer_nudge_btn"
                  onClick={() => nudge_timer(60)}
                >
                  +1m
                </button>
                <button
                  type="button"
                  className="timer_nudge_btn"
                  onClick={() => nudge_timer(300)}
                >
                  +5m
                </button>
                <form
                  className="timer_custom_form"
                  onSubmit={submit_custom_mins}
                >
                  <input
                    type="number"
                    min="0.1"
                    max="99"
                    step="any"
                    inputMode="decimal"
                    className="timer_custom_input"
                    aria-label="Custom minutes"
                    placeholder="min"
                    value={custom_mins}
                    onChange={(e) => set_custom_mins(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        set_custom_mins('');
                        e.currentTarget.blur();
                      }
                    }}
                  />
                </form>
              </div>

              <div className="timer_actions">
                {finished ? (
                  <>
                    <button
                      type="button"
                      className="timer_primary_btn"
                      onClick={dismiss_finished}
                    >
                      Done
                    </button>
                    <button
                      type="button"
                      className="timer_icon_btn is_lg"
                      aria-label="Restart timer"
                      title="Restart"
                      onClick={() => {
                        reset();
                        toggle_running();
                      }}
                    >
                      <ResetIcon />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className={`timer_primary_btn${running ? ' is_paused_style' : ''}`}
                      onClick={() => toggle_running()}
                    >
                      {running ? <PauseIcon /> : <PlayIcon />}
                      <span>{running ? 'Pause' : 'Start'}</span>
                    </button>
                    <button
                      type="button"
                      className="timer_icon_btn is_lg"
                      aria-label="Reset timer"
                      title="Reset"
                      disabled={!can_reset}
                      onClick={reset}
                    >
                      <ResetIcon />
                    </button>
                  </>
                )}
              </div>
            </>
          )}

          {mode === 'pomodoro' && (
            <>
              <div className="timer_phase_row">
                {pomo_phases.map((p) => {
                  const active = pomo_phase === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`timer_phase_chip${active ? ' is_active' : ''}`}
                      onClick={() => set_pomo_phase(p.id)}
                    >
                      <span>{p.label}</span>
                      <span className="timer_phase_mins">{p.mins}m</span>
                    </button>
                  );
                })}
              </div>

              <div className="timer_cycle_card">
                <div className="timer_cycle_top">
                  <span className="timer_cycle_label">
                    Session {pomo_cycle} of 4
                  </span>
                  <div className="timer_cycle_nudge">
                    <button
                      type="button"
                      className="timer_nudge_btn is_mini"
                      onClick={() => nudge_timer(-60)}
                    >
                      -1m
                    </button>
                    <button
                      type="button"
                      className="timer_nudge_btn is_mini"
                      onClick={() => nudge_timer(300)}
                    >
                      +5m
                    </button>
                  </div>
                </div>
                <div
                  className="timer_cycle_dots"
                  aria-label={`Round ${pomo_cycle} of 4`}
                >
                  {[1, 2, 3, 4].map((num) => {
                    const is_done =
                      pomo_phase === 'long_break' ||
                      num < pomo_cycle ||
                      (num === pomo_cycle &&
                        (pomo_phase !== 'focus' || finished));
                    const is_curr =
                      !is_done && num === pomo_cycle && pomo_phase === 'focus';
                    return (
                      <span
                        key={num}
                        className={[
                          'timer_cycle_dot',
                          is_done ? 'is_done' : '',
                          is_curr ? 'is_current' : '',
                          is_curr && running ? 'is_live' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="timer_actions">
                {finished ? (
                  <>
                    <button
                      type="button"
                      className="timer_primary_btn"
                      onClick={() => advance_pomo_phase(true)}
                    >
                      <SkipIcon />
                      <span>
                        {pomo_phase === 'focus' ? 'Start Break' : 'Next Focus'}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="timer_icon_btn is_lg"
                      aria-label="Reset session"
                      title="Reset"
                      onClick={reset}
                    >
                      <ResetIcon />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className={`timer_primary_btn${running ? ' is_paused_style' : ''}`}
                      onClick={() => toggle_running()}
                    >
                      {running ? <PauseIcon /> : <PlayIcon />}
                      <span>{running ? 'Pause' : 'Start'}</span>
                    </button>
                    <button
                      type="button"
                      className="timer_icon_btn is_lg"
                      aria-label="Next phase"
                      title="Skip to next phase"
                      onClick={() => advance_pomo_phase(false)}
                    >
                      <SkipIcon />
                    </button>
                    <button
                      type="button"
                      className="timer_icon_btn is_lg"
                      aria-label="Reset phase"
                      title="Reset"
                      disabled={!can_reset}
                      onClick={reset}
                    >
                      <ResetIcon />
                    </button>
                  </>
                )}
              </div>
            </>
          )}

          {mode === 'stopwatch' && (
            <>
              <div className="timer_laps_box">
                {sw_laps.length === 0 ? (
                  <div className="timer_laps_empty">
                    No laps yet — tap Lap while running
                  </div>
                ) : (
                  <div className="timer_laps_list">
                    {sw_laps.map((lap) => {
                      const split = format_stopwatch(lap.split_ms);
                      const total = format_stopwatch(lap.total_ms);
                      const is_best = lap.split_ms === lap_bounds.best;
                      const is_worst = lap.split_ms === lap_bounds.worst;
                      const row_cls = [
                        'timer_lap_row',
                        is_best ? 'is_best' : '',
                        is_worst ? 'is_worst' : '',
                      ]
                        .filter(Boolean)
                        .join(' ');
                      return (
                        <div key={lap.id} className={row_cls}>
                          <span className="timer_lap_idx">
                            #{String(lap.index).padStart(2, '0')}
                          </span>
                          <span className="timer_lap_split">
                            +{split.main}.{split.centis}
                          </span>
                          <span className="timer_lap_total">
                            {total.main}.{total.centis}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="timer_actions">
                <button
                  type="button"
                  className={`timer_primary_btn${running ? ' is_paused_style' : ''}`}
                  onClick={() => toggle_running()}
                >
                  {running ? <PauseIcon /> : <PlayIcon />}
                  <span>{running ? 'Pause' : 'Start'}</span>
                </button>
                <button
                  type="button"
                  className="timer_icon_btn is_lg"
                  aria-label="Record lap"
                  title="Record lap"
                  disabled={sw_elapsed_ms <= 0}
                  onClick={() => record_lap()}
                >
                  <FlagIcon />
                </button>
                <button
                  type="button"
                  className="timer_icon_btn is_lg"
                  aria-label="Reset stopwatch"
                  title="Reset"
                  disabled={!can_reset}
                  onClick={reset}
                >
                  <ResetIcon />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import '../styles/fonts.css';
import '../styles/lookup.css';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function tier_from_depth(depth) {
  if (depth >= 0.68) return 3;
  if (depth >= 0.34) return 2;
  return 1;
}

const spring_stiffness = 295;
const spring_damping = 22;

export default function LookupApp() {
  const [state, set_state] = useState({
    visible: false,
    phase: 'idle',
    trigger: 'touchpad',
    placement: 'below',
    depth: 0,
    loading: false,
    entry: null,
  });
  const [active_tier, set_active_tier] = useState(1);
  const [copied_note, set_copied_note] = useState('');

  const card_ref = useRef(null);
  const audio_ref = useRef(null);
  const copy_timer = useRef(null);
  const prev_visible_ref = useRef(false);
  const tier_ref = useRef(1);
  const raf_ref = useRef(0);
  const spring_ref = useRef({
    val: 0,
    vel: 0,
    target: 0,
    holding: false,
    last_ts: 0,
  });

  const apply_card_vars = useCallback((raw_val, holding) => {
    const el = card_ref.current;
    if (!el) return;
    const bounded = clamp(raw_val, 0, 1);
    const elastic = clamp(raw_val, 0, 1.03);
    const width_px = 268 + elastic * 104;
    const radius_px = 22 + bounded * 4;
    const scale = holding ? 1 + bounded * 0.012 : 1;

    el.style.setProperty('--card-w', `${width_px.toFixed(2)}px`);
    el.style.setProperty('--card-r', `${radius_px.toFixed(2)}px`);
    el.style.setProperty('--depth-pct', `${(bounded * 100).toFixed(2)}%`);
    el.style.setProperty('--press-scale', scale.toFixed(4));
  }, []);

  useEffect(() => {
    const unsub = window.ripple?.on_lookup_state?.((next) => {
      if (next && typeof next === 'object') {
        set_state(next);
      }
    });
    return () => {
      unsub?.();
      clearTimeout(copy_timer.current);
      cancelAnimationFrame(raf_ref.current);
    };
  }, []);

  useEffect(() => {
    const target = clamp(Number(state.depth) || 0, 0, 1);
    const holding = state.phase === 'holding';
    const sp = spring_ref.current;
    sp.target = target;
    sp.holding = holding;

    if (!state.visible) {
      cancelAnimationFrame(raf_ref.current);
      raf_ref.current = 0;
      prev_visible_ref.current = false;
      sp.val = 0;
      sp.vel = 0;
      tier_ref.current = 1;
      set_active_tier(1);
      return;
    }

    if (!prev_visible_ref.current) {
      prev_visible_ref.current = true;
      sp.val = target;
      sp.vel = 0;
      const start_tier = tier_from_depth(target);
      tier_ref.current = start_tier;
      set_active_tier(start_tier);
      apply_card_vars(target, holding);
    }

    if (raf_ref.current) return;
    sp.last_ts = performance.now();

    const step = (ts) => {
      const dt = Math.min(0.028, Math.max(0.004, (ts - sp.last_ts) / 1000));
      sp.last_ts = ts;

      const accel =
        (sp.target - sp.val) * spring_stiffness - sp.vel * spring_damping;
      sp.vel += accel * dt;
      sp.val += sp.vel * dt;

      apply_card_vars(sp.val, sp.holding);

      const next_tier = tier_from_depth(clamp(sp.val, 0, 1));
      if (next_tier !== tier_ref.current) {
        tier_ref.current = next_tier;
        set_active_tier(next_tier);
      }

      if (Math.abs(sp.target - sp.val) < 0.0012 && Math.abs(sp.vel) < 0.002) {
        sp.val = sp.target;
        sp.vel = 0;
        apply_card_vars(sp.val, sp.holding);
        const settled_tier = tier_from_depth(sp.val);
        if (settled_tier !== tier_ref.current) {
          tier_ref.current = settled_tier;
          set_active_tier(settled_tier);
        }
        raf_ref.current = 0;
        return;
      }

      raf_ref.current = requestAnimationFrame(step);
    };

    raf_ref.current = requestAnimationFrame(step);
  }, [state.visible, state.depth, state.phase, apply_card_vars]);

  useEffect(() => {
    const on_key_down = (e) => {
      if (e.key === 'Escape') {
        window.ripple?.lookup_action?.({ type: 'dismiss' });
      }
    };
    window.addEventListener('keydown', on_key_down);
    return () => window.removeEventListener('keydown', on_key_down);
  }, []);

  const flash_copied = useCallback((label = 'Copied') => {
    clearTimeout(copy_timer.current);
    set_copied_note(label);
    copy_timer.current = setTimeout(() => set_copied_note(''), 1400);
  }, []);

  const depth = clamp(Number(state.depth) || 0, 0, 1);
  const is_locked = state.phase === 'locked';
  const is_closing = state.phase === 'closing';
  const entry = state.entry;

  const on_card_enter = () => {
    if (is_locked) {
      window.ripple?.lookup_set_ignore_mouse?.(false);
    }
  };

  const on_card_leave = () => {
    if (is_locked) {
      window.ripple?.lookup_set_ignore_mouse?.(true);
    }
  };

  const on_wheel = (e) => {
    if (!is_locked) return;
    const scroller = e.target?.closest?.('.lookup_scroll_region');
    if (scroller && scroller.scrollHeight > scroller.clientHeight) {
      const at_top = scroller.scrollTop <= 0;
      const at_bottom =
        scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
      if ((e.deltaY > 0 && !at_bottom) || (e.deltaY < 0 && !at_top)) {
        return;
      }
    }
    e.preventDefault();
    const step = e.deltaY > 0 ? 0.16 : -0.16;
    const next_depth = clamp(depth + step, 0.18, 1);
    window.ripple?.lookup_action?.({ type: 'set_depth', depth: next_depth });
  };

  const set_tier_depth = (target_depth) => {
    window.ripple?.lookup_action?.({ type: 'set_depth', depth: target_depth });
  };

  const play_audio = () => {
    if (!entry?.audio_url) return;
    try {
      if (audio_ref.current) {
        audio_ref.current.pause();
      }
      const audio = new Audio(entry.audio_url);
      audio_ref.current = audio;
      audio.play().catch(() => {});
    } catch {
      // Audio playback blocked or unavailable.
    }
  };

  const copy_summary = () => {
    if (!entry?.term) return;
    const text = entry.short_def
      ? `${entry.term} — ${entry.short_def}`
      : entry.term;
    window.ripple?.lookup_action?.({ type: 'copy', text });
    flash_copied('Copied');
  };

  const pivot_term = (word) => {
    window.ripple?.lookup_action?.({ type: 'pivot', term: word });
  };

  const open_url = (url) => {
    if (!url) return;
    window.ripple?.lookup_action?.({ type: 'open_url', url });
  };

  const ask_gemini = () => {
    if (!entry?.term) return;
    window.ripple?.lookup_action?.({ type: 'ask_gemini', term: entry.term });
  };

  const copy_color = (hex) => {
    window.ripple?.lookup_action?.({ type: 'copy', text: hex });
    flash_copied(`Copied ${hex}`);
  };

  const copy_image = () => {
    if (!entry?.preview_url) return;
    window.ripple?.lookup_action?.({
      type: 'copy_image',
      data_url: entry.preview_url,
    });
    flash_copied('Image Copied');
  };

  const ask_gemini_image = () => {
    if (!entry?.preview_url) return;
    window.ripple?.lookup_action?.({
      type: 'ask_gemini_image',
      data_url: entry.preview_url,
      alt_text: entry.term || '',
      ocr_text: entry.ocr_text || '',
    });
  };

  const dismiss = () => {
    window.ripple?.lookup_action?.({ type: 'dismiss' });
  };

  if (!state.visible) {
    return <div className="lookup_stage" />;
  }

  return (
    <div
      className={`lookup_stage is_${state.placement === 'above' ? 'above' : 'below'}`}
    >
      <div
        ref={card_ref}
        className={`lookup_card is_tier_${active_tier}${is_locked ? ' is_locked' : ' is_holding'}${is_closing ? ' is_closing' : ''}`}
        onMouseEnter={on_card_enter}
        onMouseLeave={on_card_leave}
        onWheel={on_wheel}
      >
        <div className="lookup_specular_beam" aria-hidden="true">
          <div className="lookup_specular_fill" />
        </div>

        <div className="lookup_header">
          <div className="lookup_title_wrap">
            {entry?.color_hex && (
              <span
                className="lookup_swatch"
                style={{ backgroundColor: entry.color_hex }}
                aria-hidden="true"
              />
            )}
            <span className="lookup_term">
              {entry?.term || (state.loading ? 'Looking up' : 'Lookup')}
            </span>
            {entry?.badge && (
              <span className="lookup_badge">{entry.badge}</span>
            )}
          </div>

          <div className="lookup_header_right">
            {entry?.audio_url && (
              <button
                type="button"
                className="lookup_icon_btn"
                title="Play pronunciation"
                onClick={play_audio}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M11 5 6 9H3v6h3l5 4V5Zm4.5 3.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            )}

            {is_locked && (
              <button
                type="button"
                className="lookup_icon_btn"
                aria-label="Close Ripple Lookup"
                onClick={dismiss}
              >
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M18 6 6 18M6 6l12 12"
                    stroke="currentColor"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            )}
          </div>
        </div>

        {entry?.phonetic && (
          <div className="lookup_phonetic">{entry.phonetic}</div>
        )}

        {entry?.preview_url && (
          <div className="lookup_preview_wrap">
            <img
              src={entry.preview_url}
              alt={entry.term || 'Captured region'}
              className="lookup_preview_img"
              draggable={false}
            />
          </div>
        )}

        {state.loading && !entry?.short_def ? (
          <div className="lookup_shimmer_stack" aria-hidden="true">
            <div className="lookup_shimmer_line" />
            <div className="lookup_shimmer_line is_short" />
          </div>
        ) : (
          <div className="lookup_short_def">
            {entry?.short_def || 'Hold deeper to reveal more.'}
          </div>
        )}

        <div
          className={`lookup_tier_section${active_tier >= 2 ? ' is_open' : ''}`}
        >
          <div className="lookup_tier_inner">
            {Array.isArray(entry?.meanings) && entry.meanings.length > 0 && (
              <div className="lookup_meanings">
                {entry.meanings.slice(0, 2).map((m, idx) => (
                  <div key={`${m.pos}-${idx}`} className="lookup_meaning_row">
                    {m.pos && <span className="lookup_pos">{m.pos}</span>}
                    <span className="lookup_meaning_text">
                      {m.definitions?.[0]}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {Array.isArray(entry?.palette) && entry.palette.length > 0 && (
              <div className="lookup_chips_block">
                <span className="lookup_section_label">Palette</span>
                <div className="lookup_palette_row">
                  {entry.palette.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className="lookup_palette_chip"
                      onClick={() => copy_color(hex)}
                    >
                      <span
                        className="lookup_palette_dot"
                        style={{ backgroundColor: hex }}
                      />
                      <span>{hex}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(entry?.synonyms) && entry.synonyms.length > 0 && (
              <div className="lookup_chips_block">
                <span className="lookup_section_label">
                  {entry?.kind === 'visual' ? 'Detected Words' : 'Synonyms'}
                </span>
                <div className="lookup_chips">
                  {entry.synonyms.slice(0, 6).map((syn) => (
                    <button
                      key={syn}
                      type="button"
                      className="lookup_chip"
                      onClick={() => pivot_term(syn)}
                    >
                      {syn}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(entry?.antonyms) && entry.antonyms.length > 0 && (
              <div className="lookup_chips_block">
                <span className="lookup_section_label">Antonyms</span>
                <div className="lookup_chips">
                  {entry.antonyms.slice(0, 4).map((ant) => (
                    <button
                      key={ant}
                      type="button"
                      className="lookup_chip is_muted"
                      onClick={() => pivot_term(ant)}
                    >
                      {ant}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div
          className={`lookup_tier_section${active_tier >= 3 ? ' is_open' : ''}`}
        >
          <div className="lookup_tier_inner lookup_scroll_region">
            {Array.isArray(entry?.examples) && entry.examples.length > 0 && (
              <div className="lookup_block">
                <span className="lookup_section_label">Usage</span>
                {entry.examples.slice(0, 2).map((ex, idx) => (
                  <p key={idx} className="lookup_example">
                    {ex}
                  </p>
                ))}
              </div>
            )}

            {entry?.context_summary && (
              <div className="lookup_block">
                <span className="lookup_section_label">
                  {entry.context_title || 'Context'}
                </span>
                <p className="lookup_context">{entry.context_summary}</p>
              </div>
            )}

            <div className="lookup_actions">
              {entry?.kind === 'visual' ? (
                <>
                  <button
                    type="button"
                    className="lookup_btn is_primary"
                    onClick={ask_gemini_image}
                  >
                    Ask Gemini
                  </button>
                  <button
                    type="button"
                    className="lookup_btn"
                    onClick={copy_image}
                  >
                    {copied_note || 'Copy Image'}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="lookup_btn is_primary"
                    onClick={ask_gemini}
                  >
                    Ask Gemini
                  </button>
                  <button
                    type="button"
                    className="lookup_btn"
                    onClick={copy_summary}
                  >
                    {copied_note || 'Copy'}
                  </button>
                </>
              )}
              {entry?.context_url && (
                <button
                  type="button"
                  className="lookup_btn"
                  onClick={() => open_url(entry.context_url)}
                >
                  Source
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="lookup_footer">
          <div
            className="lookup_segmented"
            style={{ '--tier-idx': active_tier - 1 }}
          >
            <div className="lookup_segmented_thumb" aria-hidden="true" />
            {[
              { id: 1, label: 'Quick', target: 0.22 },
              { id: 2, label: 'Details', target: 0.52 },
              { id: 3, label: 'Deep', target: 0.94 },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                className={`lookup_seg_btn${active_tier === t.id ? ' is_active' : ''}`}
                onClick={() => set_tier_depth(t.target)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <span className="lookup_hint">
            {is_locked
              ? 'Scroll · Esc'
              : active_tier < 3
                ? 'Hold deeper'
                : 'Release to pin'}
          </span>
        </div>
      </div>
    </div>
  );
}

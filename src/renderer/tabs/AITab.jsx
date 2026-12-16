import { useEffect, useRef, useState } from 'react';

export default function AITab({ is_active = false, is_dragging = false }) {
  const [view_state, set_view_state] = useState({
    loading: false,
    ready: false,
    can_go_back: false,
    error: '',
  });
  const host_ref = useRef(null);

  useEffect(() => {
    const unsub = window.ripple?.on_gemini_state?.((next) => {
      if (next && typeof next === 'object') {
        set_view_state((prev) => ({ ...prev, ...next }));
      }
    });
    return () => unsub?.();
  }, []);

  useEffect(() => {
    const should_show = is_active && !is_dragging;
    if (!should_show) {
      window.ripple?.sync_gemini_view?.({ visible: false });
      return undefined;
    }

    let cancelled = false;
    let settled = false;

    const push_bounds = () => {
      if (cancelled || !settled) return;
      const el = host_ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (
        rect.width < 80 ||
        rect.height < 80 ||
        rect.left < 0 ||
        rect.top < 0
      ) {
        return;
      }
      window.ripple?.sync_gemini_view?.({
        visible: true,
        bounds: {
          x: rect.left,
          y: rect.top,
          width: rect.width,
          height: rect.height,
        },
      });
    };

    const settle_timer = setTimeout(() => {
      settled = true;
      push_bounds();
    }, 360);

    const observer =
      typeof ResizeObserver !== 'undefined' && host_ref.current
        ? new ResizeObserver(push_bounds)
        : null;

    if (observer && host_ref.current) {
      observer.observe(host_ref.current);
    }

    return () => {
      cancelled = true;
      clearTimeout(settle_timer);
      observer?.disconnect();
    };
  }, [is_active, is_dragging]);

  useEffect(() => {
    return () => {
      window.ripple?.sync_gemini_view?.({ visible: false });
    };
  }, []);

  const dot_cls = view_state.error
    ? ' is_err'
    : view_state.loading
      ? ' is_loading'
      : '';

  return (
    <div className="ai_wrap">
      <div className="ai_head">
        <div className="ai_head_left">
          <span className={`ai_status_dot${dot_cls}`} />
          <span className="ai_title">Gemini Web</span>
        </div>

        <div className="ai_head_actions" data-no-swipe="true">
          <button
            type="button"
            className="ai_pill_btn"
            aria-label="Back"
            disabled={!view_state.can_go_back}
            onClick={() => window.ripple?.gemini_action?.('back')}
          >
            Back
          </button>
          <button
            type="button"
            className="ai_pill_btn"
            aria-label="Reload Gemini"
            onClick={() => window.ripple?.gemini_action?.('reload')}
          >
            Reload
          </button>
          <button
            type="button"
            className="ai_pill_btn"
            aria-label="Open in browser"
            onClick={() => window.ripple?.gemini_action?.('open_external')}
          >
            Browser
          </button>
          <button
            type="button"
            className="ai_pill_btn"
            aria-label="Reset Gemini login session"
            onClick={() => window.ripple?.gemini_action?.('reset_session')}
          >
            Sign out
          </button>
        </div>
      </div>

      <div ref={host_ref} className="ai_web_host" data-no-swipe="true">
        <span className="ai_web_placeholder">
          {view_state.error
            ? view_state.error
            : is_dragging
              ? 'Gemini Web'
              : 'Loading Gemini...'}
        </span>
      </div>

      {view_state.error && <div className="ai_err">{view_state.error}</div>}
    </div>
  );
}

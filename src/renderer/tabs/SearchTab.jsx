import { useEffect, useRef, useState } from 'react';
import { resolve_search_target } from '../../shared/search_utils.js';

export default function SearchTab({ is_active = false, on_searched }) {
  const [query, set_query] = useState('');
  const [busy, set_busy] = useState(false);
  const [err, set_err] = useState('');
  const input_ref = useRef(null);

  useEffect(() => {
    if (!is_active) {
      input_ref.current?.blur();
    }
  }, [is_active]);

  const target = resolve_search_target(query);

  const handle_submit = async (e) => {
    e.preventDefault();
    if (!target || busy) return;
    set_busy(true);
    set_err('');

    try {
      const res = await window.ripple?.open_search(query);
      if (res?.ok) {
        set_query('');
        on_searched?.(res);
      } else {
        set_err(res?.error || 'Could not open browser');
      }
    } catch (ex) {
      set_err(ex?.message || 'Could not open browser');
    } finally {
      set_busy(false);
    }
  };

  const badge_label = !target
    ? 'Omnibox'
    : target.kind === 'url'
      ? 'Direct URL'
      : 'Google Search';
  const hint_text = err
    ? err
    : !target
      ? 'Type a search query, domain, or localhost:port'
      : target.kind === 'url'
        ? `Opens ${target.url}`
        : `Searches Google for "${target.label}"`;

  return (
    <div className="search_wrap">
      <div className="search_header">
        <span className="search_title">Web Search</span>
        <span className="search_badge">{badge_label}</span>
      </div>

      <form
        className="search_form"
        onSubmit={handle_submit}
        data-no-swipe="true"
      >
        <div className="search_input_box">
          <svg
            className="search_icon"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="11"
              cy="11"
              r="7"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="m20 20-3.5-3.5"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <input
            ref={input_ref}
            type="text"
            aria-label="Search web or enter URL"
            className="search_input"
            value={query}
            placeholder="Search or enter URL..."
            onChange={(e) => {
              set_query(e.target.value);
              if (err) set_err('');
            }}
          />
        </div>
        <button type="submit" className="search_go" disabled={!target || busy}>
          {target?.kind === 'url' ? 'Open' : 'Go'}
        </button>
      </form>

      <div className={`search_hint${err ? ' is_err' : ''}`}>{hint_text}</div>
    </div>
  );
}

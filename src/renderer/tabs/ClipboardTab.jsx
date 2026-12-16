import { useEffect, useRef, useState } from 'react';
import { format_clip_age } from '../hooks/use_clipboard.js';

export default function ClipboardTab({
  items = [],
  busy = false,
  is_active = false,
  on_copy,
  on_remove,
  on_clear,
}) {
  const [copied_id, set_copied_id] = useState('');
  const [now, set_now] = useState(() => Date.now());
  const copy_timer = useRef(null);

  useEffect(() => {
    return () => clearTimeout(copy_timer.current);
  }, []);

  useEffect(() => {
    if (!is_active || items.length === 0) return undefined;
    set_now(Date.now());
    const timer = setInterval(() => set_now(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [is_active, items.length]);

  const handle_copy = async (item) => {
    if (busy) return;
    const ok = await on_copy?.(item.text);
    if (!ok) return;
    set_copied_id(item.id);
    clearTimeout(copy_timer.current);
    copy_timer.current = setTimeout(() => set_copied_id(''), 1200);
  };

  return (
    <div className="clip_wrap">
      <div className="clip_head">
        <div className="clip_title_group">
          <span className="clip_title">Clipboard</span>
          {items.length > 0 && (
            <span className="clip_count">{items.length}</span>
          )}
        </div>
        <button
          type="button"
          className="clip_clear_btn"
          data-no-swipe="true"
          disabled={busy || items.length === 0}
          onClick={() => on_clear?.()}
        >
          Clear
        </button>
      </div>

      {items.length === 0 ? (
        <div className="clip_empty">
          <div className="clip_empty_title">Clipboard Empty</div>
          <div className="clip_empty_hint">
            Press Ctrl+C anywhere to capture text
          </div>
        </div>
      ) : (
        <div className="clip_list">
          {items.map((item) => {
            const is_copied = copied_id === item.id;
            const age = format_clip_age(item.copied_at, now);

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                className={`clip_row${is_copied ? ' is_copied' : ''}`}
                title={item.text}
                onClick={() => handle_copy(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handle_copy(item);
                  }
                }}
              >
                <span className="clip_text">{item.preview || item.text}</span>
                <div className="clip_meta">
                  {is_copied ? (
                    <span className="clip_copied_tag">Copied</span>
                  ) : (
                    age && <span className="clip_age">{age}</span>
                  )}
                  <button
                    type="button"
                    className="clip_del"
                    data-no-swipe="true"
                    aria-label="Remove clipboard entry"
                    disabled={busy}
                    onClick={(e) => {
                      e.stopPropagation();
                      on_remove?.(item.id);
                    }}
                  >
                    ×
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

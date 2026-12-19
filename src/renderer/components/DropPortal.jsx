import { useState } from 'react';
import '../styles/shelf.css';

export default function DropPortal({ item_count = 0, on_drop }) {
  const [is_over, set_is_over] = useState(false);

  const on_drag_over = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
    if (!is_over) set_is_over(true);
  };

  const on_drag_leave = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    set_is_over(false);
  };

  const on_zone_drop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    set_is_over(false);
    on_drop?.(e.dataTransfer);
  };

  return (
    <div className="drop_portal" data-no-swipe="true">
      <div
        className={`drop_zone${is_over ? ' is_over' : ''}`}
        onDragEnter={on_drag_over}
        onDragOver={on_drag_over}
        onDragLeave={on_drag_leave}
        onDrop={on_zone_drop}
      >
        <span className="drop_zone_icon" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path
              d="M4 14.5V17a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-2.5M12 4v11m0 0-4-4m4 4 4-4"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <span className="drop_zone_title">Drop to Hold on Shelf</span>
        <span className="drop_zone_sub">
          {item_count > 0
            ? `${item_count} staged · drag out into any app anytime`
            : 'Files, screenshots, browser images, or links'}
        </span>
      </div>
    </div>
  );
}

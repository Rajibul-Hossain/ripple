import { useState } from 'react';
import { format_bytes } from '../utils/drop_extract.js';
import '../styles/shelf.css';

function ItemBadge({ item }) {
  if (item.icon_url) {
    return (
      <img
        className="shelf_item_icon_img"
        src={item.icon_url}
        alt=""
        draggable={false}
      />
    );
  }

  const tag =
    item.kind === 'folder'
      ? 'DIR'
      : item.kind === 'link'
        ? 'URL'
        : item.kind === 'text'
          ? 'TXT'
          : (item.ext || 'FILE').slice(0, 4).toUpperCase();

  return <span className={`shelf_item_ext is_${item.kind}`}>{tag}</span>;
}

export default function ShelfTab({
  items = [],
  status_note = '',
  on_drop_more,
  on_remove_item,
  on_clear_items,
  on_reveal_item,
  on_copy_text,
  on_drag_out_start,
}) {
  const [over_list, set_over_list] = useState(false);

  const on_drag_over = (e) => {
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
    if (!over_list) set_over_list(true);
  };

  const on_drag_leave = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    set_over_list(false);
  };

  const on_drop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    set_over_list(false);
    on_drop_more?.(e.dataTransfer);
  };

  const on_card_drag_start = (item) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    on_drag_out_start?.();
    window.ripple?.start_shelf_drag?.(item.id);
  };

  return (
    <div
      className={`shelf_tab${over_list ? ' is_drop_over' : ''}`}
      onDragOver={on_drag_over}
      onDragLeave={on_drag_leave}
      onDrop={on_drop}
    >
      <div className="shelf_header">
        <div className="shelf_title_group">
          <span className="shelf_title">Drop Shelf</span>
          <span className="shelf_count">{items.length}</span>
          {status_note && <span className="shelf_note">{status_note}</span>}
        </div>

        <div className="shelf_header_actions" data-no-swipe="true">
          {items.length > 0 && (
            <button
              type="button"
              className="shelf_action_btn"
              onClick={() => on_clear_items?.()}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="shelf_list">
        {items.length === 0 ? (
          <div className="shelf_empty">
            <span className="shelf_empty_title">
              Drop files, images, or links here
            </span>
            <span className="shelf_empty_sub">
              Drag anything to the top bezel to park it while switching apps,
              then drag it straight back out.
            </span>
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="shelf_item"
              data-no-swipe="true"
              draggable
              onDragStart={on_card_drag_start(item)}
              title="Drag out into any Windows app"
            >
              <div className="shelf_item_thumb">
                <ItemBadge item={item} />
              </div>

              <div className="shelf_item_meta">
                <div className="shelf_item_name">{item.name}</div>
                <div className="shelf_item_sub">
                  <span>
                    {item.kind === 'folder'
                      ? 'Folder'
                      : format_bytes(item.size)}
                  </span>
                  <span className="shelf_drag_cue">· drag out</span>
                </div>
              </div>

              <div className="shelf_item_btns">
                {(item.kind === 'link' || item.kind === 'text') &&
                  item.text && (
                    <button
                      type="button"
                      className="shelf_mini_btn"
                      title="Copy text"
                      onClick={(e) => {
                        e.stopPropagation();
                        on_copy_text?.(item.text, 'Copied');
                      }}
                    >
                      Copy
                    </button>
                  )}

                <button
                  type="button"
                  className="shelf_mini_btn"
                  title="Show in Explorer"
                  onClick={(e) => {
                    e.stopPropagation();
                    on_reveal_item?.(item.id);
                  }}
                >
                  Show
                </button>

                <button
                  type="button"
                  className="shelf_mini_btn is_del"
                  aria-label={`Remove ${item.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    on_remove_item?.(item.id);
                  }}
                >
                  ×
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

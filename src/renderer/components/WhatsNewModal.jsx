import '../styles/whats_new.css';

export default function WhatsNewModal({ note, on_dismiss }) {
  if (!note) return null;

  return (
    <div
      className="wn_card"
      role="dialog"
      aria-label={note.title || "What's New"}
      data-no-swipe="true"
    >
      <div className="wn_head">
        <div className="wn_title_group">
          <span className="wn_pill_badge">v{note.version}</span>
          <span className="wn_title">{note.title}</span>
        </div>
        <button
          type="button"
          className="wn_close_btn"
          aria-label="Dismiss What's New"
          onClick={() => on_dismiss?.(note.version)}
        >
          ×
        </button>
      </div>

      {note.subtitle && <p className="wn_subtitle">{note.subtitle}</p>}

      <div className="wn_list">
        {(note.highlights ?? []).map((item) => (
          <div key={item.title} className="wn_item">
            <span className="wn_item_tag">{item.tag}</span>
            <div className="wn_item_copy">
              <div className="wn_item_title">{item.title}</div>
              <div className="wn_item_detail">{item.detail}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="wn_foot">
        <span className="wn_foot_hint">Shown once per version</span>
        <button
          type="button"
          className="wn_cta_btn"
          onClick={() => on_dismiss?.(note.version)}
        >
          Got it
        </button>
      </div>
    </div>
  );
}

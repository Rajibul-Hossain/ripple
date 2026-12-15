import Equalizer from '../components/Equalizer.jsx';

function MusicGlyph({ size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M9 18V6.2l10-2V16"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="6.5"
        cy="18"
        r="2.5"
        stroke="currentColor"
        strokeWidth="1.9"
      />
      <circle
        cx="16.5"
        cy="16"
        r="2.5"
        stroke="currentColor"
        strokeWidth="1.9"
      />
    </svg>
  );
}

export default function MediaTab({
  media,
  app_label,
  busy,
  on_play_pause,
  on_next,
  on_prev,
}) {
  if (!media?.active) {
    return (
      <div className="media_empty">
        <div className="media_empty_icon">
          <MusicGlyph size={18} />
        </div>
        <div className="media_empty_title">Nothing Playing</div>
        <div className="media_empty_hint">
          Play Spotify, YouTube, or desktop audio
        </div>
      </div>
    );
  }

  return (
    <div className="media_wrap">
      <div className="media_top">
        {media.art ? (
          <img className="media_art" src={media.art} alt="" draggable={false} />
        ) : (
          <div className="media_art_fallback">
            <MusicGlyph size={22} />
          </div>
        )}

        <div className="media_info">
          <div className="media_title" title={media.title}>
            {media.title || 'Unknown Track'}
          </div>
          <div className="media_artist" title={media.artist}>
            {media.artist || media.album || 'Unknown Artist'}
          </div>
          {app_label && <div className="media_app">{app_label}</div>}
        </div>

        <Equalizer playing={media.playing} size="md" />
      </div>

      <div className="media_controls">
        <button
          type="button"
          className="media_ctrl_btn"
          aria-label="Previous track"
          disabled={busy}
          onClick={on_prev}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M6 6h2.2v12H6V6Zm3.6 6 9.4 6V6l-9.4 6Z" />
          </svg>
        </button>

        <button
          type="button"
          className="media_ctrl_btn is_primary"
          aria-label={media.playing ? 'Pause' : 'Play'}
          disabled={busy}
          onClick={on_play_pause}
        >
          {media.playing ? (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <rect x="6" y="5" width="4.2" height="14" rx="1.2" />
              <rect x="13.8" y="5" width="4.2" height="14" rx="1.2" />
            </svg>
          ) : (
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M7.5 5.2v13.6L19 12 7.5 5.2Z" />
            </svg>
          )}
        </button>

        <button
          type="button"
          className="media_ctrl_btn"
          aria-label="Next track"
          disabled={busy}
          onClick={on_next}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M15.8 6H18v12h-2.2V6ZM5 18l9.4-6L5 6v12Z" />
          </svg>
        </button>
      </div>
    </div>
  );
}

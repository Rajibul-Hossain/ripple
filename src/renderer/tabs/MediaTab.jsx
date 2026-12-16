import Equalizer from '../components/Equalizer.jsx';
import { is_spotify_source } from '../utils/pill_activity.js';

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

function SpotifyGlyph({ size = 14 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.58 14.42a.75.75 0 0 1-1.03.25c-2.82-1.72-6.37-2.11-10.55-1.15a.75.75 0 1 1-.34-1.46c4.58-1.05 8.5-.6 11.67 1.33.36.22.47.68.25 1.03Zm1.47-3.27a.94.94 0 0 1-1.29.31c-3.23-1.99-8.15-2.56-11.97-1.4a.94.94 0 0 1-.55-1.8c4.36-1.32 9.79-.68 13.5 1.6.44.27.58.85.31 1.29Zm.13-3.4c-3.87-2.3-10.26-2.51-13.96-1.39a1.12 1.12 0 1 1-.65-2.15c4.24-1.29 11.3-1.04 15.75 1.6a1.12 1.12 0 0 1-1.14 1.94Z" />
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

  const is_spotify =
    is_spotify_source(media.app) || /spotify/i.test(app_label || '');
  const primary_art = media.art || media.artist_art || '';

  return (
    <div className={`media_wrap${is_spotify ? ' is_spotify' : ''}`}>
      <div className="media_top">
        <div className="media_info">
          {(app_label || is_spotify) && (
            <div className={`media_app${is_spotify ? ' is_spotify' : ''}`}>
              {is_spotify && <SpotifyGlyph size={12} />}
              <span>{is_spotify ? 'Spotify' : app_label}</span>
              <span className={is_spotify ? 'media_eq_spotify' : ''}>
                <Equalizer playing={media.playing} size="sm" />
              </span>
            </div>
          )}

          <div className="media_title" title={media.title}>
            {media.title || 'Unknown Track'}
          </div>

          <div className="media_artist" title={media.artist}>
            {media.artist || media.album || 'Unknown Artist'}
          </div>
        </div>

        <div className="media_art_box">
          {primary_art ? (
            <img
              className="media_art"
              src={primary_art}
              alt=""
              draggable={false}
            />
          ) : (
            <div
              className={`media_art_fallback${is_spotify ? ' is_spotify' : ''}`}
            >
              {is_spotify ? (
                <SpotifyGlyph size={26} />
              ) : (
                <MusicGlyph size={22} />
              )}
            </div>
          )}

          {is_spotify && primary_art && (
            <span className="media_spotify_badge" title="Spotify">
              <SpotifyGlyph size={12} />
            </span>
          )}
        </div>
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

import { useEffect, useRef, useState } from 'react';
import { use_settings_store } from '../store/use_settings_store.js';
import '../styles/vision_drawer.css';

const GEMINI_PROMPTS = [
  {
    id: 'explain',
    label: 'Explain',
    prompt: 'Explain what is shown in this image clearly and concisely.',
  },
  {
    id: 'extract',
    label: 'Extract Code / Text',
    prompt:
      'Transcribe all text or code in this image cleanly with exact formatting.',
  },
  {
    id: 'solve',
    label: 'Solve',
    prompt: 'Solve the problem shown in this image step by step.',
  },
  {
    id: 'translate',
    label: 'Translate',
    prompt: 'Translate all visible text in this image into natural English.',
  },
];

function format_shortcut_badge(accel) {
  if (!accel || accel === 'off') return '';
  return accel.replace(/CommandOrControl/g, 'Ctrl');
}

export default function VisionDrawer({
  result,
  is_active = false,
  is_dragging = false,
  on_close,
  on_recapture,
}) {
  const vision_shortcut = use_settings_store(
    (s) => s.settings.vision_shortcut,
  );
  const shortcut_badge = format_shortcut_badge(vision_shortcut);

  const [mode, set_mode] = useState('overview');
  const [copied_key, set_copied_key] = useState('');
  const [lens_state, set_lens_state] = useState({
    loading: false,
    can_go_back: false,
    error: '',
  });
  const lens_slot_ref = useRef(null);
  const last_capture_id_ref = useRef(0);
  const settled_at_ref = useRef(0);

  useEffect(() => {
    const unsub = window.ripple?.on_vision_lens_state?.((st) => {
      if (st && typeof st === 'object') {
        set_lens_state((prev) => ({ ...prev, ...st }));
      }
    });
    return () => unsub?.();
  }, []);

  useEffect(() => {
    if (!result?.captured_at) return;
    if (result.captured_at !== last_capture_id_ref.current) {
      last_capture_id_ref.current = result.captured_at;
      set_mode('overview');
    }
  }, [result?.captured_at]);

  useEffect(() => {
    if (is_active && !is_dragging) {
      settled_at_ref.current = performance.now() + 450;
    }
  }, [is_active, is_dragging]);

  useEffect(() => {
    const should_show = Boolean(
      result && is_active && !is_dragging && mode === 'lens',
    );

    if (!should_show) {
      window.ripple?.vision_sync_lens?.({ visible: false });
      return undefined;
    }

    let cancelled = false;
    let settled = false;

    const push_bounds = () => {
      if (cancelled || !settled) return;
      const el = lens_slot_ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const x = Math.round(rect.left) + 1;
      const y = Math.round(rect.top) + 1;
      const width = Math.round(rect.width) - 2;
      const height = Math.round(rect.height) - 2;

      if (x < 0 || y < 0 || width < 80 || height < 80) {
        return;
      }

      window.ripple?.vision_sync_lens?.({
        visible: true,
        bounds: { x, y, width, height },
        crop_data_url: result.crop_data_url,
      });
    };

    const delay_ms = Math.max(
      40,
      Math.round(settled_at_ref.current - performance.now()),
    );

    const settle_timer = setTimeout(() => {
      settled = true;
      push_bounds();
    }, delay_ms);

    const observer =
      typeof ResizeObserver !== 'undefined' && lens_slot_ref.current
        ? new ResizeObserver(push_bounds)
        : null;

    if (observer && lens_slot_ref.current) {
      observer.observe(lens_slot_ref.current);
    }

    return () => {
      cancelled = true;
      clearTimeout(settle_timer);
      observer?.disconnect();
    };
  }, [result, is_active, is_dragging, mode]);

  useEffect(() => {
    return () => {
      window.ripple?.vision_sync_lens?.({ visible: false });
    };
  }, []);

  const flash_copied = (key) => {
    set_copied_key(key);
    setTimeout(() => {
      set_copied_key((prev) => (prev === key ? '' : prev));
    }, 1200);
  };

  if (!result) {
    return (
      <div className="vision-drawer is-empty">
        <div className="vd-empty-card" data-no-swipe="true">
          <div className="vd-empty-orb" aria-hidden="true" />
          <div className="vd-empty-title">Ripple Vision</div>
          <p className="vd-empty-desc">
            Circle or drag across anything on your screen for instant OCR, color
            palettes, Google Lens, and Gemini.
          </p>
          <button
            type="button"
            className="vd-capture-cta"
            onClick={on_recapture}
          >
            Capture Screen
            {shortcut_badge && <kbd>{shortcut_badge}</kbd>}
          </button>
        </div>
      </div>
    );
  }

  const handle_copy_image = async () => {
    await window.ripple?.vision_action?.({ type: 'copy_image' });
    flash_copied('image');
  };

  const handle_copy_text = async (text, key = 'ocr') => {
    if (!text) return;
    await window.ripple?.copy_clipboard?.(text);
    flash_copied(key);
  };

  const handle_save_shelf = async () => {
    const res = await window.ripple?.vision_action?.({ type: 'save_temp' });
    if (res?.ok && res.file_path) {
      await window.ripple?.add_shelf_files?.([res.file_path]);
      flash_copied('shelf');
    }
  };

  const handle_ask_gemini = async (prompt_text) => {
    window.ripple?.vision_sync_lens?.({ visible: false });
    await window.ripple?.vision_action?.({
      type: 'ask_gemini',
      prompt: prompt_text,
    });
  };

  return (
    <div className="vision-drawer">
      <div className="vd-header">
        <div className="vd-thumb-wrap">
          <img
            className="vd-thumb"
            src={result.crop_data_url}
            alt="Captured selection"
            draggable={false}
          />
        </div>

        <div className="vd-title-col">
          <div className="vd-title-row">
            <span className="vd-badge">Ripple Vision</span>
            {result.size && (
              <span className="vd-dims">
                {result.size.width} x {result.size.height}
              </span>
            )}
          </div>
          <div className="vd-segmented" data-no-swipe="true">
            <button
              type="button"
              className={`vd-seg-btn ${mode === 'overview' ? 'active' : ''}`}
              onClick={() => set_mode('overview')}
            >
              Overview
            </button>
            <button
              type="button"
              className={`vd-seg-btn ${mode === 'lens' ? 'active' : ''}`}
              onClick={() => set_mode('lens')}
            >
              Google Lens
            </button>
          </div>
        </div>

        <div className="vd-header-actions" data-no-swipe="true">
          <button
            type="button"
            className="vd-icon-btn"
            title={
              shortcut_badge
                ? `New selection (${shortcut_badge})`
                : 'New selection'
            }
            onClick={on_recapture}
          >
            +
          </button>
          <button
            type="button"
            className="vd-icon-btn"
            title="Close Vision"
            onClick={() => {
              window.ripple?.vision_sync_lens?.({ visible: false });
              on_close?.();
            }}
          >
            x
          </button>
        </div>
      </div>

      {mode === 'overview' ? (
        <div className="vd-body" data-no-swipe="true">
          <div className="vd-quick-bar">
            <button
              type="button"
              className="vd-pill-btn"
              onClick={handle_copy_image}
            >
              {copied_key === 'image' ? 'Image Copied' : 'Copy Image'}
            </button>
            <button
              type="button"
              className="vd-pill-btn"
              onClick={handle_save_shelf}
            >
              {copied_key === 'shelf' ? 'Added to Shelf' : 'Drop to Shelf'}
            </button>
            <button
              type="button"
              className="vd-pill-btn accent"
              onClick={() => set_mode('lens')}
            >
              Visual Match
            </button>
          </div>

          {result.palette?.length > 0 && (
            <div className="vd-section">
              <div className="vd-section-label">Colors</div>
              <div className="vd-swatches">
                {result.palette.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    className="vd-swatch"
                    onClick={() => handle_copy_text(hex, hex)}
                    title={`Copy ${hex}`}
                  >
                    <span
                      className="vd-swatch-dot"
                      style={{ backgroundColor: hex }}
                    />
                    <span>{copied_key === hex ? 'Copied' : hex}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {result.entities?.length > 0 && (
            <div className="vd-section">
              <div className="vd-section-label">Detected</div>
              <div className="vd-chips">
                {result.entities.map((ent, idx) => (
                  <button
                    key={`${ent.type}-${idx}`}
                    type="button"
                    className="vd-chip"
                    onClick={() => {
                      if (ent.type === 'url') {
                        window.ripple?.open_launcher?.(ent.value);
                      } else {
                        handle_copy_text(ent.value, `ent-${idx}`);
                      }
                    }}
                  >
                    {copied_key === `ent-${idx}` ? 'Copied' : ent.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="vd-section">
            <div className="vd-section-head">
              <span className="vd-section-label">Ask Gemini</span>
              <span className="vd-hint-sub">
                Auto-attaches crop in Gemini tab
              </span>
            </div>
            <div className="vd-chips">
              {GEMINI_PROMPTS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="vd-chip gemini"
                  onClick={() => handle_ask_gemini(item.prompt)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="vd-section vd-ocr-box">
            <div className="vd-section-head">
              <span className="vd-section-label">Extracted Text</span>
              {result.ocr_text && (
                <button
                  type="button"
                  className="vd-mini-btn"
                  onClick={() => handle_copy_text(result.ocr_text, 'ocr')}
                >
                  {copied_key === 'ocr' ? 'Copied' : 'Copy Text'}
                </button>
              )}
            </div>
            <div className="vd-ocr-content">
              {result.ocr_loading ? (
                <span className="vd-muted vd-pulse">
                  Reading text locally...
                </span>
              ) : result.ocr_text ? (
                <pre>{result.ocr_text}</pre>
              ) : (
                <span className="vd-muted">
                  No selectable text detected in this crop. Use Visual Match or
                  Ask Gemini above.
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="vd-lens-wrap">
          <div className="vd-lens-toolbar" data-no-swipe="true">
            <button
              type="button"
              className="vd-mini-btn"
              disabled={!lens_state.can_go_back}
              onClick={() => window.ripple?.vision_lens_action?.('back')}
            >
              Back
            </button>
            <button
              type="button"
              className="vd-mini-btn"
              onClick={() => window.ripple?.vision_lens_action?.('reload')}
            >
              Reload
            </button>
            <button
              type="button"
              className="vd-mini-btn"
              onClick={() =>
                window.ripple?.vision_lens_action?.('open_external')
              }
            >
              Open in Browser
            </button>
            {lens_state.loading && (
              <span className="vd-lens-status">Searching Lens...</span>
            )}
          </div>
          <div
            ref={lens_slot_ref}
            className="vd-lens-slot"
            data-no-swipe="true"
          >
            <span className="vd-lens-placeholder">
              {lens_state.error
                ? lens_state.error
                : is_dragging
                  ? 'Google Lens'
                  : 'Loading Google Lens...'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
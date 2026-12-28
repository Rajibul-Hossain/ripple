import { useEffect, useRef, useState } from 'react';
import '../styles/vision_drawer.css';

const GEMINI_PROMPTS = [
  { id: 'explain', label: 'Explain', prompt: 'Explain what is shown in this image clearly and concisely.' },
  { id: 'extract', label: 'Extract Code / Text', prompt: 'Transcribe all text or code in this image cleanly with proper formatting.' },
  { id: 'solve', label: 'Solve', prompt: 'Solve the problem shown in this image step by step.' },
  { id: 'translate', label: 'Translate', prompt: 'Translate all visible text in this image into natural English.' },
];

export default function VisionDrawer({ result, on_close, on_recapture }) {
  const [mode, set_mode] = useState('overview'); // 'overview' | 'lens'
  const [copied_key, set_copied_key] = useState('');
  const lens_slot_ref = useRef(null);

  const flash_copied = (key) => {
    set_copied_key(key);
    setTimeout(() => {
      set_copied_key((prev) => (prev === key ? '' : prev));
    }, 1200);
  };

  // Sync embedded Google Lens WebContentsView bounds when Lens tab is active
  useEffect(() => {
    if (!result) return undefined;

    if (mode !== 'lens') {
      window.ripple?.vision_sync_lens?.({ show: false });
      return undefined;
    }

    const sync_bounds = () => {
      const el = lens_slot_ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      window.ripple?.vision_sync_lens?.({
        show: true,
        bounds: {
          x: Math.round(rect.left),
          y: Math.round(rect.top),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        },
        crop_data_url: result.crop_data_url,
      });
    };

    const timer = setTimeout(sync_bounds, 40);
    window.addEventListener('resize', sync_bounds);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', sync_bounds);
      window.ripple?.vision_sync_lens?.({ show: false });
    };
  }, [mode, result]);

  if (!result) return null;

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
    await window.ripple?.vision_action?.({ type: 'save_shelf' });
    flash_copied('shelf');
  };

  const handle_ask_gemini = async (prompt_text) => {
    window.ripple?.vision_sync_lens?.({ show: false });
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
          <div className="vd-segmented">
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

        <div className="vd-header-actions">
          <button
            type="button"
            className="vd-icon-btn"
            title="New selection (Ctrl+Shift+V)"
            onClick={on_recapture}
          >
            +
          </button>
          <button
            type="button"
            className="vd-icon-btn"
            title="Close Vision"
            onClick={() => {
              window.ripple?.vision_sync_lens?.({ show: false });
              on_close?.();
            }}
          >
            x
          </button>
        </div>
      </div>

      {mode === 'overview' ? (
        <div className="vd-body">
          <div className="vd-quick-bar">
            <button type="button" className="vd-pill-btn" onClick={handle_copy_image}>
              {copied_key === 'image' ? 'Image Copied' : 'Copy Image'}
            </button>
            <button type="button" className="vd-pill-btn" onClick={handle_save_shelf}>
              {copied_key === 'shelf' ? 'Saved to Shelf' : 'Drop to Shelf'}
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
                    <span className="vd-swatch-dot" style={{ backgroundColor: hex }} />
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
              <span className="vd-hint-sub">Copies image and opens Gemini tab</span>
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
              {result.ocr_text ? (
                <pre>{result.ocr_text}</pre>
              ) : (
                <span className="vd-muted">
                  No selectable text detected in this crop. Use Visual Match or Ask Gemini above.
                </span>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="vd-lens-wrap">
          <div className="vd-lens-toolbar">
            <button
              type="button"
              className="vd-mini-btn"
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
              onClick={() => window.ripple?.vision_lens_action?.('open_external')}
            >
              Open in Browser
            </button>
          </div>
          <div ref={lens_slot_ref} className="vd-lens-slot" />
        </div>
      )}
    </div>
  );
}
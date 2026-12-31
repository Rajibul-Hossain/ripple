import { normalize_view_bounds } from './gemini_view_svc.js';

const lens_url = 'https://www.google.com/?olud';
const lens_partition = 'persist:ripple-vision-lens';
const lens_zoom = 0.62;

const injected_css = `
  html, body {
    color-scheme: dark;
    overflow-x: hidden !important;
  }
  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.22);
    border-radius: 999px;
  }
  ::-webkit-scrollbar-thumb:hover {
    background: rgba(255, 255, 255, 0.36);
  }
`;

export function create_lens_view_svc({
  WebContentsView,
  shell,
  get_window,
  on_state = null,
  on_escape = null,
} = {}) {
  let view = null;
  let attached = false;
  let pending_data_url = null;
  let last_uploaded_data_url = null;

  let state = {
    visible: false,
    loading: false,
    can_go_back: false,
    url: lens_url,
    error: '',
  };

  function emit_state(patch) {
    state = { ...state, ...patch };
    on_state?.(state);
  }

  function read_can_go_back(wc) {
    if (!wc || wc.isDestroyed?.()) return false;
    if (typeof wc.navigationHistory?.canGoBack === 'function') {
      return wc.navigationHistory.canGoBack();
    }
    return typeof wc.canGoBack === 'function' ? wc.canGoBack() : false;
  }

  async function inject_crop(data_url) {
    if (!view || view.webContents?.isDestroyed?.() || !data_url) return false;

    const script = `
      (async () => {
        try {
          const res = await fetch(${JSON.stringify(data_url)});
          const blob = await res.blob();
          const file = new File([blob], 'ripple-vision.png', { type: 'image/png' });
          const dt = new DataTransfer();
          dt.items.add(file);

          const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

          for (let attempt = 0; attempt < 22; attempt += 1) {
            const input =
              document.querySelector('input[type="file"][accept*="image"]') ||
              document.querySelector('input[type="file"]');
            if (input) {
              input.files = dt.files;
              input.dispatchEvent(new Event('change', { bubbles: true }));
              return true;
            }

            if (attempt === 2 || attempt === 7) {
              const lensBtn =
                document.querySelector('[aria-label*="Search by image" i]') ||
                document.querySelector('[data-base-lens-url]');
              lensBtn?.click?.();
            }

            await sleep(200);
          }

          const target =
            document.querySelector('[role="dialog"]') ||
            document.body ||
            document;
          const paste_ev = new ClipboardEvent('paste', {
            bubbles: true,
            cancelable: true,
            clipboardData: dt,
          });
          target.dispatchEvent(paste_ev);
          return true;
        } catch {
          return false;
        }
      })();
    `;

    try {
      return Boolean(await view.webContents.executeJavaScript(script, true));
    } catch {
      return false;
    }
  }

  function ensure_view() {
    if (view && !view.webContents?.isDestroyed?.()) return view;

    view = new WebContentsView({
      webPreferences: {
        partition: lens_partition,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    view.setBackgroundColor?.('#0d1017');
    view.setBorderRadius?.(13);

    const wc = view.webContents;
    wc.setZoomFactor?.(lens_zoom);

    wc.setWindowOpenHandler?.(({ url }) => {
      if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
        shell?.openExternal?.(url);
      }
      return { action: 'deny' };
    });

    wc.on?.('before-input-event', (event, input) => {
      if (
        input?.type === 'keyDown' &&
        input?.alt &&
        (input?.key === 'F4' || input?.code === 'F4')
      ) {
        event.preventDefault();
        return;
      }
      if (input?.type === 'keyDown' && input?.key === 'Escape') {
        hide();
        on_escape?.();
      }
    });

    wc.on?.('did-start-loading', () => {
      emit_state({ loading: true, error: '' });
    });

    wc.on?.('did-stop-loading', () => {
      wc.setZoomFactor?.(lens_zoom);
      wc.insertCSS?.(injected_css).catch(() => {});

      const url = wc.getURL?.() || state.url;
      const can_go_back = read_can_go_back(wc);

      if (pending_data_url) {
        const payload = pending_data_url;
        pending_data_url = null;
        last_uploaded_data_url = payload;
        emit_state({ loading: true, can_go_back, url });
        void inject_crop(payload).finally(() => {
          emit_state({ loading: false });
        });
        return;
      }

      emit_state({ loading: false, can_go_back, url });
    });

    wc.on?.('did-navigate', (_e, url) => {
      emit_state({
        url: url || state.url,
        can_go_back: read_can_go_back(wc),
      });
    });

    wc.on?.(
      'did-fail-load',
      (_e, error_code, error_desc, _url, is_main_frame) => {
        if (!is_main_frame || error_code === -3) return;
        emit_state({
          loading: false,
          error: error_desc || 'Failed to load Google Lens',
        });
      },
    );

    return view;
  }

  function show(raw_bounds, crop_data_url) {
    const bounds = normalize_view_bounds(raw_bounds);
    const win = get_window?.();
    if (!bounds || !win || win.isDestroyed?.()) return false;

    const v = ensure_view();
    if (!attached) {
      win.contentView?.addChildView?.(v);
      attached = true;
    }
    v.setBorderRadius?.(13);
    v.setBounds?.(bounds);
    emit_state({ visible: true });

    const is_new_crop =
      typeof crop_data_url === 'string' &&
      crop_data_url.startsWith('data:image/') &&
      crop_data_url !== last_uploaded_data_url;

    if (is_new_crop) {
      pending_data_url = crop_data_url;
      emit_state({ loading: true, error: '' });
      v.webContents?.loadURL?.(lens_url);
    } else if (!v.webContents?.getURL?.()) {
      emit_state({ loading: true, error: '' });
      v.webContents?.loadURL?.(lens_url);
    }

    return true;
  }

  function hide() {
    if (!view || !attached) {
      if (state.visible) emit_state({ visible: false });
      return false;
    }
    const win = get_window?.();
    if (win && !win.isDestroyed?.()) {
      win.contentView?.removeChildView?.(view);
    }
    attached = false;
    emit_state({ visible: false });
    return true;
  }

  function sync(payload = {}) {
    if (!payload.visible) {
      hide();
      return { ok: true, visible: false, state };
    }
    const ok = show(payload.bounds, payload.crop_data_url);
    return { ok, visible: ok, state };
  }

  async function action(kind) {
    if (kind === 'open_external') {
      const target =
        view && !view.webContents?.isDestroyed?.()
          ? view.webContents.getURL?.() || lens_url
          : lens_url;
      await shell?.openExternal?.(target);
      return { ok: true, state };
    }

    if (!view || view.webContents?.isDestroyed?.()) {
      return { ok: false, state };
    }

    const wc = view.webContents;
    if (kind === 'reload') {
      if (last_uploaded_data_url) {
        pending_data_url = last_uploaded_data_url;
        wc.loadURL?.(lens_url);
      } else {
        wc.reload?.();
      }
      return { ok: true, state };
    }

    if (kind === 'back') {
      if (typeof wc.navigationHistory?.canGoBack === 'function') {
        if (wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
      } else if (wc.canGoBack?.()) {
        wc.goBack();
      }
      return { ok: true, state };
    }

    return { ok: false, state };
  }

  function reset_crop_cache() {
    pending_data_url = null;
    last_uploaded_data_url = null;
  }

  function dispose() {
    hide();
    reset_crop_cache();
    if (view && !view.webContents?.isDestroyed?.()) {
      view.webContents.close?.();
    }
    view = null;
  }

  return {
    sync,
    hide,
    action,
    reset_crop_cache,
    dispose,
  };
}

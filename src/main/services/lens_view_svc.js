const LENS_URL = 'https://lens.google.com/';
const LENS_PARTITION = 'persist:ripple-vision-lens';

export function create_lens_view_svc({
  WebContentsView,
  session,
  shell,
  get_window,
  on_state = null,
}) {
  let view = null;
  let attached = false;
  let visible = false;
  let pending_data_url = null;
  let last_bounds = { x: 0, y: 0, width: 0, height: 0 };

  function emit_state(patch) {
    on_state?.({
      visible,
      loading: Boolean(view && !view.webContents.isDestroyed() && view.webContents.isLoading()),
      url: view && !view.webContents.isDestroyed() ? view.webContents.getURL() : LENS_URL,
      ...patch,
    });
  }

  async function inject_image_into_lens(data_url) {
    if (!view || view.webContents.isDestroyed() || !data_url) return false;

    const script = `
      (async () => {
        try {
          const res = await fetch(${JSON.stringify(data_url)});
          const blob = await res.blob();
          const file = new File([blob], 'ripple-vision.png', { type: 'image/png' });
          const dt = new DataTransfer();
          dt.items.add(file);

          const input = document.querySelector('input[type="file"]');
          if (input) {
            input.files = dt.files;
            input.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          }

          const pasteEvent = new ClipboardEvent('paste', {
            bubbles: true,
            cancelable: true,
            clipboardData: dt,
          });
          document.dispatchEvent(pasteEvent);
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
    if (view && !view.webContents.isDestroyed()) return view;

    const ses = session.fromPartition(LENS_PARTITION);
    view = new WebContentsView({
      webPreferences: {
        session: ses,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    view.setBackgroundColor('#0d1017');

    view.webContents.setWindowOpenHandler(({ url }) => {
      if (url && /^https?:\/\//i.test(url)) {
        shell.openExternal(url);
      }
      return { action: 'deny' };
    });

    view.webContents.on('did-start-loading', () => emit_state({ loading: true }));

    view.webContents.on('did-finish-load', async () => {
      emit_state({ loading: false });
      if (pending_data_url) {
        const payload = pending_data_url;
        pending_data_url = null;
        setTimeout(() => {
          void inject_image_into_lens(payload);
        }, 350);
      }
    });

    return view;
  }

  function sync({ show = false, bounds = null, crop_data_url = null } = {}) {
    const win = get_window?.();
    if (!win || win.isDestroyed()) return { ok: false };

    if (!show) {
      hide();
      return { ok: true };
    }

    const v = ensure_view();
    if (!attached) {
      win.contentView.addChildView(v);
      attached = true;
    }

    if (bounds) {
      last_bounds = {
        x: Math.max(0, Math.round(bounds.x || 0)),
        y: Math.max(0, Math.round(bounds.y || 0)),
        width: Math.max(1, Math.round(bounds.width || 1)),
        height: Math.max(1, Math.round(bounds.height || 1)),
      };
      v.setBounds(last_bounds);
    }

    v.setVisible(true);
    visible = true;

    if (crop_data_url) {
      pending_data_url = crop_data_url;
      void v.webContents.loadURL(LENS_URL);
    } else if (!v.webContents.getURL()) {
      void v.webContents.loadURL(LENS_URL);
    }

    emit_state({ visible: true });
    return { ok: true };
  }

  function action(type) {
    if (!view || view.webContents.isDestroyed()) return { ok: false };
    if (type === 'back' && view.webContents.canGoBack()) {
      view.webContents.goBack();
    } else if (type === 'reload') {
      view.webContents.reload();
    } else if (type === 'open_external') {
      const url = view.webContents.getURL() || LENS_URL;
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
    return { ok: true };
  }

  function hide() {
    visible = false;
    if (view && !view.webContents.isDestroyed()) {
      view.setVisible(false);
    }
    emit_state({ visible: false });
  }

  function dispose() {
    hide();
    if (view) {
      const win = get_window?.();
      if (attached && win && !win.isDestroyed()) {
        try {
          win.contentView.removeChildView(view);
        } catch {
          // Ignore teardown errors
        }
      }
      if (!view.webContents.isDestroyed()) {
        view.webContents.close();
      }
      view = null;
      attached = false;
    }
  }

  return { sync, action, hide, dispose };
}
const gemini_url = 'https://gemini.google.com/app';
const gemini_partition = 'persist:gemini';
const gemini_zoom = 0.8;

const auth_hosts = new Set([
  'accounts.google.com',
  'accounts.youtube.com',
  'myaccount.google.com',
  'gds.google.com',
  'consent.google.com',
  'gemini.google.com',
]);

export function build_clean_user_agent(raw_ua = '') {
  return String(raw_ua)
    .replace(/\s*Electron\/[^\s]+/gi, '')
    .replace(/\s*ripple\/[^\s]+/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function is_auth_url(raw_url) {
  if (typeof raw_url !== 'string' || !raw_url) return false;
  try {
    const parsed = new URL(raw_url);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      auth_hosts.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

export function normalize_view_bounds(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const x = Math.round(Number(raw.x));
  const y = Math.round(Number(raw.y));
  const width = Math.round(Number(raw.width));
  const height = Math.round(Number(raw.height));
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    x < 0 ||
    y < 0 ||
    width < 80 ||
    height < 80
  ) {
    return null;
  }
  return { x, y, width, height };
}

export function create_gemini_view_svc({
  WebContentsView,
  session,
  shell,
  get_window,
  on_state = null,
  on_escape = null,
} = {}) {
  let view = null;
  let attached = false;
  let loaded = false;
  let auth_opening_until = 0;
  const auth_windows = new Set();

  let state = {
    loading: false,
    ready: false,
    can_go_back: false,
    url: gemini_url,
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

  function ensure_view() {
    if (view && !view.webContents?.isDestroyed?.()) return view;

    const ses = session.fromPartition(gemini_partition);
    const clean_ua = build_clean_user_agent(ses.getUserAgent?.() || '');
    if (clean_ua) {
      ses.setUserAgent?.(clean_ua);
    }

    view = new WebContentsView({
      webPreferences: {
        partition: gemini_partition,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    view.setBackgroundColor?.('#131314');

    const wc = view.webContents;
    if (clean_ua) {
      wc.setUserAgent?.(clean_ua);
    }
    wc.setZoomFactor?.(gemini_zoom);

    wc.setWindowOpenHandler?.(({ url }) => {
      if (is_auth_url(url)) {
        auth_opening_until = Date.now() + 2000;
        return {
          action: 'allow',
          overrideBrowserWindowOptions: {
            width: 480,
            height: 640,
            autoHideMenuBar: true,
            alwaysOnTop: true,
            webPreferences: {
              partition: gemini_partition,
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true,
            },
          },
        };
      }
      if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
        shell?.openExternal?.(url);
      }
      return { action: 'deny' };
    });

    wc.on?.('did-create-window', (child_win) => {
      auth_opening_until = 0;
      auth_windows.add(child_win);
      if (clean_ua) {
        child_win.webContents?.setUserAgent?.(clean_ua);
      }
      child_win.on?.('closed', () => {
        auth_windows.delete(child_win);
      });
    });

    wc.on?.('before-input-event', (_event, input) => {
      if (input?.type === 'keyDown' && input?.key === 'Escape') {
        hide();
        on_escape?.();
      }
    });

    wc.on?.('did-start-loading', () => {
      emit_state({ loading: true, error: '' });
    });

    wc.on?.('did-stop-loading', () => {
      wc.setZoomFactor?.(gemini_zoom);
      emit_state({
        loading: false,
        ready: true,
        can_go_back: read_can_go_back(wc),
        url: wc.getURL?.() || state.url,
      });
    });

    wc.on?.('did-navigate', (_e, url) => {
      emit_state({
        url: url || state.url,
        can_go_back: read_can_go_back(wc),
      });
    });

    wc.on?.('did-navigate-in-page', (_e, url) => {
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
          error: error_desc || 'Failed to load Gemini',
        });
      },
    );

    return view;
  }

  function show(raw_bounds) {
    const bounds = normalize_view_bounds(raw_bounds);
    const win = get_window?.();
    if (!bounds || !win || win.isDestroyed?.()) return false;

    const v = ensure_view();
    if (!attached) {
      win.contentView?.addChildView?.(v);
      attached = true;
    }
    v.setBounds?.(bounds);

    if (!loaded) {
      loaded = true;
      emit_state({ loading: true, error: '' });
      v.webContents?.loadURL?.(gemini_url);
    }
    return true;
  }

  function hide() {
    if (!view || !attached) return false;
    const win = get_window?.();
    if (win && !win.isDestroyed?.()) {
      win.contentView?.removeChildView?.(view);
    }
    attached = false;
    return true;
  }

  function sync(payload = {}) {
    if (!payload.visible) {
      hide();
      return { ok: true, visible: false, state };
    }
    const ok = show(payload.bounds);
    return { ok, visible: ok, state };
  }

  async function action(kind) {
    if (kind === 'open_external') {
      const target =
        view && !view.webContents?.isDestroyed?.()
          ? view.webContents.getURL?.() || gemini_url
          : gemini_url;
      await shell?.openExternal?.(target);
      return { ok: true, state };
    }

    if (kind === 'reset_session') {
      const ses = session.fromPartition(gemini_partition);
      await ses.clearStorageData?.();
      emit_state({
        loading: true,
        ready: false,
        can_go_back: false,
        error: '',
      });
      if (view && !view.webContents?.isDestroyed?.()) {
        loaded = true;
        view.webContents.loadURL?.(gemini_url);
      } else {
        loaded = false;
      }
      return { ok: true, state };
    }

    if (!view || view.webContents?.isDestroyed?.()) {
      return { ok: false, state };
    }

    const wc = view.webContents;
    if (kind === 'reload') {
      emit_state({ loading: true, error: '' });
      wc.reload?.();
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

  function is_auth_open() {
    return auth_windows.size > 0 || Date.now() < auth_opening_until;
  }

  function get_state() {
    return state;
  }

  function dispose() {
    hide();
    for (const child_win of auth_windows) {
      if (!child_win.isDestroyed?.()) {
        child_win.close?.();
      }
    }
    auth_windows.clear();
    if (view && !view.webContents?.isDestroyed?.()) {
      view.webContents.close?.();
    }
    view = null;
    loaded = false;
  }

  return {
    sync,
    hide,
    action,
    is_auth_open,
    get_state,
    dispose,
  };
}

import { normalize_lookup_term } from './lookup_data_svc.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function is_safe_web_url(raw) {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function read_clip_text(clipboard_api) {
  if (typeof clipboard_api?.readText !== 'function') return '';
  try {
    const raw = await clipboard_api.readText();
    return typeof raw === 'string' ? raw : '';
  } catch {
    return '';
  }
}

async function read_clip_html(clipboard_api) {
  if (typeof clipboard_api?.readHTML !== 'function') return '';
  try {
    const raw = await clipboard_api.readHTML();
    return typeof raw === 'string' ? raw : '';
  } catch {
    return '';
  }
}

function is_vscode_empty_selection(clipboard_api) {
  if (typeof clipboard_api?.readBuffer !== 'function') return false;
  try {
    const buf = clipboard_api.readBuffer(
      'Chromium Web Custom MIME Data Format',
    );
    if (!buf || buf.length === 0) return false;
    const empty_re = /"isFromEmptySelection"\s*:\s*true/i;
    return (
      empty_re.test(buf.toString('utf8')) ||
      empty_re.test(buf.toString('utf16le'))
    );
  } catch {
    return false;
  }
}

function build_visual_entry(screen_res) {
  const colors = Array.isArray(screen_res.colors)
    ? screen_res.colors.filter((c) => typeof c === 'string').slice(0, 4)
    : [];
  const ocr_text =
    typeof screen_res.ocr_text === 'string' ? screen_res.ocr_text.trim() : '';
  const alt_text =
    typeof screen_res.alt_text === 'string' ? screen_res.alt_text.trim() : '';
  const ocr_words = ocr_text
    ? Array.from(
        new Set(
          ocr_text
            .split(/\s+/)
            .map((w) => w.replace(/^[^a-z0-9#]+|[^a-z0-9]+$/gi, ''))
            .filter((w) => w.length >= 2),
        ),
      ).slice(0, 6)
    : [];

  return {
    term: alt_text || 'Visual Lookup',
    kind: 'visual',
    badge: 'Image',
    phonetic: `${screen_res.w || 320} × ${screen_res.h || 210} px`,
    audio_url: '',
    part_of_speech: 'image',
    short_def: ocr_text
      ? ocr_text
      : colors.length > 0
        ? `Dominant tone ${colors[0]} · Deepen to inspect palette or analyze with Gemini.`
        : 'Captured region around cursor · Deepen to analyze with Gemini.',
    preview_url: screen_res.preview || '',
    palette: colors,
    ocr_text,
    meanings: [],
    synonyms: ocr_words,
    antonyms: [],
    examples: [],
    context_title: ocr_text ? 'Detected Text' : 'Visual Analysis',
    context_summary:
      ocr_text ||
      'Send this cropped image directly to Ripple Gemini to identify objects, explain diagrams, or extract details.',
    context_url: '',
    source_label: 'Ripple Visual',
    ready: true,
  };
}

export function create_lookup_svc({
  helper_client,
  window_mgr,
  data_svc,
  clipboard_api,
  clipboard_svc,
  native_image,
  global_shortcut,
  get_island_hwnd = () => '0',
  open_external = null,
  on_ask_gemini = null,
  on_ask_gemini_image = null,
} = {}) {
  let enabled = false;
  let session_seq = 0;
  let esc_registered = false;
  let hide_timer = null;
  let mouse_ignored = true;
  let locked_at = 0;
  let holding = null;
  let caps = { precision_pad: false, pressure: false, area: false };

  let state = {
    visible: false,
    phase: 'idle',
    trigger: 'touchpad',
    placement: 'below',
    depth: 0,
    loading: false,
    entry: null,
  };

  function push_state(patch) {
    state = { ...state, ...patch };
    window_mgr?.send_state(state);
  }

  function sync_escape_shortcut(want_registered) {
    if (!global_shortcut) return;
    if (want_registered && !esc_registered) {
      try {
        esc_registered = Boolean(
          global_shortcut.register('Escape', () => {
            dismiss();
          }),
        );
      } catch {
        esc_registered = false;
      }
    } else if (!want_registered && esc_registered) {
      try {
        global_shortcut.unregister('Escape');
      } catch {
        // Shortcut already unregistered.
      }
      esc_registered = false;
    }
  }

  function set_locked_guards(active) {
    sync_escape_shortcut(active);
    helper_client?.set_lookup_dismiss_watch?.(active);
    if (active) {
      locked_at = Date.now();
      mouse_ignored = true;
      window_mgr?.set_interactive(false);
    }
  }

  function dismiss({ immediate = false } = {}) {
    clearTimeout(hide_timer);
    hide_timer = null;
    session_seq += 1;
    holding = null;
    set_locked_guards(false);
    helper_client?.reset_lookup?.();

    if (!state.visible || immediate) {
      push_state({
        visible: false,
        phase: 'idle',
        depth: 0,
        loading: false,
        entry: null,
      });
      window_mgr?.hide();
      return;
    }

    window_mgr?.set_interactive(false);
    push_state({ phase: 'closing' });
    hide_timer = setTimeout(() => {
      hide_timer = null;
      push_state({
        visible: false,
        phase: 'idle',
        depth: 0,
        loading: false,
        entry: null,
      });
      window_mgr?.hide();
    }, 165);
  }

  async function capture_via_clean_copy() {
    if (!clipboard_api || !helper_client?.request_lookup_copy) return '';

    const run_copy = async () => {
      let formats = [];
      try {
        const raw_formats = clipboard_api.availableFormats?.();
        if (Array.isArray(raw_formats)) formats = raw_formats;
      } catch {
        formats = [];
      }

      const had_image = formats.some(
        (f) => typeof f === 'string' && f.startsWith('image/'),
      );
      const prev_text = await read_clip_text(clipboard_api);
      const prev_html = await read_clip_html(clipboard_api);
      let prev_img = null;
      if (had_image) {
        try {
          prev_img = clipboard_api.readImage?.() ?? null;
        } catch {
          prev_img = null;
        }
      }

      let raw_captured = '';
      try {
        try {
          clipboard_api.clear?.();
        } catch {
          // Clipboard clear unavailable.
        }
        await sleep(25);
        const ok = await helper_client.request_lookup_copy();
        if (ok) {
          for (let attempt = 0; attempt < 16; attempt += 1) {
            await sleep(25);
            const cur = await read_clip_text(clipboard_api);
            if (cur.trim()) {
              if (!is_vscode_empty_selection(clipboard_api)) {
                raw_captured = cur;
              }
              break;
            }
          }
        }
      } catch {
        raw_captured = '';
      } finally {
        try {
          if (prev_img && !prev_img.isEmpty?.()) {
            clipboard_api.writeImage?.(prev_img);
          } else if (prev_html) {
            clipboard_api.write?.({ text: prev_text, html: prev_html });
          } else if (prev_text) {
            clipboard_api.writeText?.(prev_text);
          } else {
            clipboard_api.clear?.();
          }
        } catch {
          // Best-effort clipboard restoration.
        }
      }

      return raw_captured;
    };

    try {
      if (typeof clipboard_svc?.with_suppressed === 'function') {
        return await clipboard_svc.with_suppressed(run_copy);
      }
      return await run_copy();
    } catch {
      return '';
    }
  }

  async function handle_start(ev) {
    if (!enabled) return;
    clearTimeout(hide_timer);
    hide_timer = null;
    set_locked_guards(false);

    const run_seq = ++session_seq;
    const session = {
      seq: run_seq,
      trigger: ev.trigger || 'touchpad',
      depth: clamp(Number(ev.depth) || 0.05, 0.05, 1),
      ended: false,
      shown: false,
      x: ev.x,
      y: ev.y,
    };
    holding = session;

    const exclude_hwnd = get_island_hwnd?.() || '0';
    const cap = await helper_client?.request_lookup_capture?.(exclude_hwnd);
    if (!enabled || run_seq !== session_seq) return;

    let raw_text = typeof cap?.text === 'string' ? cap.text : '';
    let anchor = cap?.has_rect
      ? { x: cap.x, y: cap.y, w: cap.w, h: cap.h }
      : { x: session.x, y: session.y, w: 0, h: 0 };

    if (!raw_text.trim()) {
      raw_text = await capture_via_clean_copy();
      if (!enabled || run_seq !== session_seq) return;
    }

    let term = normalize_lookup_term(raw_text);
    let ocr_line = '';

    if (!term && helper_client?.request_lookup_screen) {
      const scr = await helper_client.request_lookup_screen({
        x: session.x,
        y: session.y,
        allow_visual: session.trigger === 'hotkey',
      });
      if (!enabled || run_seq !== session_seq) return;

      if (scr?.mode === 'ocr_word' && scr.word) {
        term = normalize_lookup_term(scr.word);
        ocr_line = typeof scr.line === 'string' ? scr.line.trim() : '';
        anchor = {
          x: scr.x ?? session.x,
          y: scr.y ?? session.y,
          w: scr.w ?? 0,
          h: scr.h ?? 0,
        };
      } else if (scr?.mode === 'visual' && scr.preview) {
        const visual_entry = build_visual_entry(scr);
        const placement =
          window_mgr?.show_at_physical({
            x: session.x,
            y: session.y,
            w: 0,
            h: 0,
            interactive: false,
          }) || 'below';

        session.shown = true;
        const start_locked = session.ended;
        const initial_depth = start_locked
          ? Math.max(0.22, session.depth)
          : session.depth;

        push_state({
          visible: true,
          phase: start_locked ? 'locked' : 'holding',
          trigger: session.trigger,
          placement,
          depth: initial_depth,
          loading: false,
          entry: visual_entry,
        });

        if (start_locked) {
          set_locked_guards(true);
        }
        return;
      }
    }

    if (!term) {
      holding = null;
      return;
    }

    const placement =
      window_mgr?.show_at_physical({
        ...anchor,
        interactive: false,
      }) || 'below';

    session.shown = true;
    const start_locked = session.ended;
    const initial_depth = start_locked
      ? Math.max(0.22, session.depth)
      : session.depth;

    push_state({
      visible: true,
      phase: start_locked ? 'locked' : 'holding',
      trigger: session.trigger,
      placement,
      depth: initial_depth,
      loading: true,
      entry: {
        term,
        badge: ocr_line ? 'OCR' : 'Lookup',
        short_def: '',
      },
    });

    if (start_locked) {
      set_locked_guards(true);
    }

    const entry = await data_svc.resolve(term);
    if (!enabled || run_seq !== session_seq) return;

    if (!entry) {
      dismiss({ immediate: true });
      return;
    }

    const enriched =
      ocr_line && ocr_line.toLowerCase() !== entry.term.toLowerCase()
        ? {
            ...entry,
            examples:
              entry.examples?.length > 0 ? entry.examples : [ocr_line],
          }
        : entry;

    push_state({
      loading: false,
      entry: enriched,
    });
  }

  function handle_depth(ev) {
    if (!enabled || !holding || holding.seq !== session_seq || holding.ended) {
      return;
    }
    const next_depth = clamp(Number(ev.depth) || 0, 0.05, 1);
    holding.depth = next_depth;
    if (holding.shown && state.visible && state.phase === 'holding') {
      push_state({ depth: next_depth });
    }
  }

  function handle_end(ev) {
    if (!enabled || !holding || holding.seq !== session_seq || holding.ended) {
      return;
    }
    const final_depth = clamp(Number(ev.depth) || holding.depth, 0.05, 1);
    holding.ended = true;
    holding.depth = final_depth;

    if (!holding.shown || !state.visible || state.phase !== 'holding') return;

    const locked_depth = Math.max(0.22, final_depth);
    set_locked_guards(true);
    push_state({
      phase: 'locked',
      depth: locked_depth,
    });
  }

  function handle_mouse_down() {
    if (!state.visible || state.phase !== 'locked') return;
    if (Date.now() - locked_at < 140) return;
    if (mouse_ignored) {
      dismiss();
    }
  }

  function handle_helper_event(ev) {
    if (!enabled || !ev || typeof ev !== 'object') return;
    if (ev.type === 'lookup_caps') {
      caps = {
        precision_pad: Boolean(ev.precision_pad),
        pressure: Boolean(ev.pressure),
        area: Boolean(ev.area),
      };
      return;
    }
    if (ev.type === 'lookup_start') {
      handle_start(ev).catch(() => {
        holding = null;
      });
      return;
    }
    if (ev.type === 'lookup_depth') {
      handle_depth(ev);
      return;
    }
    if (ev.type === 'lookup_end') {
      handle_end(ev);
      return;
    }
    if (ev.type === 'lookup_mouse_down') {
      handle_mouse_down();
    }
  }

  async function write_data_url_image(data_url) {
    if (!data_url || !native_image || !clipboard_api?.writeImage) return false;
    const img = native_image.createFromDataURL(data_url);
    if (!img || img.isEmpty?.()) return false;
    const write = () => {
      clipboard_api.writeImage(img);
    };
    if (typeof clipboard_svc?.with_suppressed === 'function') {
      await clipboard_svc.with_suppressed(write);
    } else {
      write();
    }
    return true;
  }

  async function handle_action(action) {
    if (!action || typeof action !== 'object') return false;

    if (action.type === 'dismiss') {
      dismiss();
      return true;
    }

    if (action.type === 'set_depth') {
      if (!state.visible || state.phase === 'closing') return false;
      const next_depth = clamp(Number(action.depth) || 0.22, 0.16, 1);
      push_state({ depth: next_depth, phase: 'locked' });
      return true;
    }

    if (action.type === 'copy' && typeof action.text === 'string') {
      if (clipboard_svc?.copy_item) {
        await clipboard_svc.copy_item(action.text);
      } else {
        clipboard_api?.writeText?.(action.text);
      }
      return true;
    }

    if (action.type === 'copy_image' && typeof action.data_url === 'string') {
      return write_data_url_image(action.data_url);
    }

    if (action.type === 'pivot' && typeof action.term === 'string') {
      const run_seq = ++session_seq;
      push_state({
        loading: true,
        entry: {
          term: action.term,
          badge: 'Lookup',
          short_def: '',
        },
      });
      const entry = await data_svc.resolve(action.term);
      if (run_seq !== session_seq) return false;
      if (entry) {
        push_state({
          loading: false,
          entry,
          depth: Math.max(state.depth, 0.52),
        });
      }
      return true;
    }

    if (action.type === 'open_url' && is_safe_web_url(action.url)) {
      await open_external?.(action.url);
      dismiss();
      return true;
    }

    if (action.type === 'ask_gemini' && typeof action.term === 'string') {
      const term = action.term.trim();
      dismiss({ immediate: true });
      if (term) {
        await on_ask_gemini?.(term);
      }
      return true;
    }

    if (
      action.type === 'ask_gemini_image' &&
      typeof action.data_url === 'string'
    ) {
      await write_data_url_image(action.data_url);
      dismiss({ immediate: true });
      await on_ask_gemini_image?.({
        alt_text: action.alt_text || '',
        ocr_text: action.ocr_text || '',
      });
      return true;
    }

    return false;
  }

  function set_ignore_mouse(ignore) {
    mouse_ignored = Boolean(ignore);
    if (!state.visible || state.phase === 'closing') return;
    window_mgr?.set_interactive(!mouse_ignored);
  }

  function start() {
    enabled = true;
    window_mgr?.warm();
    helper_client?.on_lookup_event?.(handle_helper_event);
    helper_client?.set_lookup_watch?.({
      enabled: true,
      ripple_hwnd: get_island_hwnd?.() || '0',
    });
  }

  function set_enabled(next_enabled) {
    const flag = Boolean(next_enabled);
    if (flag) {
      start();
      return;
    }
    enabled = false;
    dismiss({ immediate: true });
    helper_client?.on_lookup_event?.(null);
    helper_client?.set_lookup_watch?.({ enabled: false, ripple_hwnd: '0' });
  }

  function stop() {
    enabled = false;
    clearTimeout(hide_timer);
    hide_timer = null;
    set_locked_guards(false);
    helper_client?.on_lookup_event?.(null);
    helper_client?.set_lookup_watch?.({ enabled: false, ripple_hwnd: '0' });
    window_mgr?.destroy();
  }

  function get_caps() {
    return { ...caps };
  }

  return {
    start,
    set_enabled,
    stop,
    dismiss,
    handle_action,
    set_ignore_mouse,
    get_caps,
  };
}
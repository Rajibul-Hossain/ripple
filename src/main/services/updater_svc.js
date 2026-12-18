const default_repo = 'Rajibul-Hossain/ripple';
const update_server = 'https://update.electronjs.org';
const check_interval_ms = 10 * 60 * 1000;
const startup_delay_ms = 12 * 1000;
const firstrun_delay_ms = 60 * 1000;

export function build_update_feed_url({
  repo = default_repo,
  platform = process.platform,
  arch = process.arch,
  version = '0.0.0',
} = {}) {
  return `${update_server}/${repo}/${platform}-${arch}/${version}`;
}

function format_release_label(release_name) {
  if (typeof release_name === 'string') {
    const clean = release_name.trim();
    if (clean && clean.length <= 32) return clean;
  }
  return 'New version';
}

export function create_updater_svc({
  auto_updater,
  dialog_api,
  app_api,
  repo = default_repo,
  platform = process.platform,
  arch = process.arch,
  argv = process.argv,
  is_packaged = Boolean(app_api?.isPackaged),
  on_before_quit_for_update = null,
  on_state = null,
} = {}) {
  let started = false;
  let checking = false;
  let downloaded = false;
  let manual_source = '';
  let startup_timer = null;
  let interval_timer = null;

  const current_version = app_api?.getVersion?.() || '0.0.0';
  const supported =
    is_packaged && (platform === 'win32' || platform === 'darwin');

  let state = {
    status: supported ? 'idle' : 'unsupported',
    current_version,
    release_name: '',
    error: '',
  };

  function emit_state(patch) {
    state = { ...state, ...patch };
    on_state?.({ ...state });
  }

  function stop_timers() {
    clearTimeout(startup_timer);
    clearInterval(interval_timer);
    startup_timer = null;
    interval_timer = null;
  }

  function run_check({ source = 'auto' } = {}) {
    if (!supported || !auto_updater) {
      emit_state({ status: 'unsupported', error: '' });
      if (source === 'tray') {
        dialog_api?.showMessageBox?.({
          type: 'info',
          title: 'Ripple Updates',
          message: 'Auto-updates are only available in packaged builds.',
        });
      }
      return false;
    }

    if (downloaded || checking || state.status === 'downloading') {
      return false;
    }

    checking = true;
    manual_source = source === 'auto' ? '' : source;
    emit_state({ status: 'checking', error: '' });

    try {
      auto_updater.checkForUpdates();
      return true;
    } catch (err) {
      const src = manual_source;
      checking = false;
      manual_source = '';
      const msg = err?.message || 'Could not check for updates.';
      emit_state({ status: 'error', error: msg });
      if (src === 'tray') {
        dialog_api?.showMessageBox?.({
          type: 'error',
          title: 'Update Check Failed',
          message: msg,
        });
      }
      return false;
    }
  }

  function start() {
    if (started || !supported || !auto_updater) return false;
    started = true;

    const url = build_update_feed_url({
      repo,
      platform,
      arch,
      version: current_version,
    });

    try {
      auto_updater.setFeedURL({
        url,
        headers: {
          'User-Agent': `${repo}/${current_version} (${platform}: ${arch})`,
        },
      });
    } catch {
      started = false;
      return false;
    }

    auto_updater.on('before-quit-for-update', () => {
      on_before_quit_for_update?.();
    });

    auto_updater.on('checking-for-update', () => {
      emit_state({ status: 'checking', error: '' });
    });

    auto_updater.on('update-available', () => {
      stop_timers();
      emit_state({ status: 'downloading', error: '' });
    });

    auto_updater.on('update-not-available', () => {
      const src = manual_source;
      checking = false;
      manual_source = '';
      emit_state({ status: 'up_to_date', error: '' });
      if (src === 'tray') {
        dialog_api?.showMessageBox?.({
          type: 'info',
          title: 'Ripple Updates',
          message: `Ripple v${current_version} is up to date.`,
        });
      }
    });

    auto_updater.on('update-downloaded', (_event, _notes, release_name) => {
      stop_timers();
      checking = false;
      downloaded = true;
      manual_source = '';
      emit_state({
        status: 'ready',
        release_name: format_release_label(release_name),
        error: '',
      });
    });

    auto_updater.on('error', (err) => {
      const src = manual_source;
      checking = false;
      manual_source = '';
      const msg = err?.message || 'Unable to reach the update server.';
      emit_state({ status: 'error', error: msg });
      if (src === 'tray') {
        dialog_api?.showMessageBox?.({
          type: 'error',
          title: 'Update Check Failed',
          message: msg,
        });
      }
    });

    const is_firstrun =
      Array.isArray(argv) && argv.includes('--squirrel-firstrun');
    const initial_delay = is_firstrun ? firstrun_delay_ms : startup_delay_ms;

    startup_timer = setTimeout(() => {
      run_check({ source: 'auto' });
      interval_timer = setInterval(() => {
        run_check({ source: 'auto' });
      }, check_interval_ms);
    }, initial_delay);

    return true;
  }

  function check_for_updates({ source = 'settings' } = {}) {
    return run_check({ source });
  }

  function install_update() {
    if (!downloaded || typeof auto_updater?.quitAndInstall !== 'function') {
      return false;
    }
    on_before_quit_for_update?.();
    auto_updater.quitAndInstall();
    return true;
  }

  function get_state() {
    return { ...state };
  }

  function dispose() {
    stop_timers();
  }

  return {
    start,
    check_for_updates,
    install_update,
    get_state,
    dispose,
  };
}

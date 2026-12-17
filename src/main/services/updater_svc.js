const default_repo = 'Rajibul-Hossain/ripple';
const update_server = 'https://update.electronjs.org';
const check_interval_ms = 60 * 60 * 1000;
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
} = {}) {
  let started = false;
  let checking = false;
  let manual_check = false;
  let startup_timer = null;
  let interval_timer = null;

  const supported =
    is_packaged && (platform === 'win32' || platform === 'darwin');

  function run_check({ manual = false } = {}) {
    if (!supported || !auto_updater) {
      if (manual) {
        dialog_api?.showMessageBox?.({
          type: 'info',
          title: 'Ripple Updates',
          message: 'Auto-updates are only available in packaged builds.',
        });
      }
      return false;
    }

    if (checking) return false;
    checking = true;
    manual_check = manual;

    try {
      auto_updater.checkForUpdates();
      return true;
    } catch (err) {
      checking = false;
      const was_manual = manual_check;
      manual_check = false;
      if (was_manual) {
        dialog_api?.showMessageBox?.({
          type: 'error',
          title: 'Update Check Failed',
          message: err?.message || 'Could not check for updates.',
        });
      }
      return false;
    }
  }

  function start() {
    if (started || !supported || !auto_updater) return false;
    started = true;

    const version = app_api?.getVersion?.() || '0.0.0';
    const url = build_update_feed_url({ repo, platform, arch, version });

    try {
      auto_updater.setFeedURL({
        url,
        headers: {
          'User-Agent': `${repo}/${version} (${platform}: ${arch})`,
        },
      });
    } catch {
      started = false;
      return false;
    }

    auto_updater.on('before-quit-for-update', () => {
      on_before_quit_for_update?.();
    });

    auto_updater.on('update-not-available', () => {
      const was_manual = manual_check;
      checking = false;
      manual_check = false;
      if (was_manual) {
        dialog_api?.showMessageBox?.({
          type: 'info',
          title: 'Ripple Updates',
          message: `Ripple v${version} is up to date.`,
        });
      }
    });

    auto_updater.on(
      'update-downloaded',
      (_event, release_notes, release_name) => {
        checking = false;
        manual_check = false;
        const label =
          platform === 'win32'
            ? release_notes ||
              release_name ||
              'A new version of Ripple is ready.'
            : release_name || 'A new version of Ripple is ready.';

        dialog_api
          ?.showMessageBox?.({
            type: 'info',
            buttons: ['Restart Now', 'Later'],
            defaultId: 0,
            cancelId: 1,
            title: 'Ripple Update Ready',
            message: label,
            detail: 'Restart Ripple to apply the downloaded update.',
          })
          ?.then(({ response }) => {
            if (response === 0) {
              on_before_quit_for_update?.();
              auto_updater.quitAndInstall();
            }
          })
          ?.catch(() => {});
      },
    );

    auto_updater.on('error', (err) => {
      const was_manual = manual_check;
      checking = false;
      manual_check = false;
      if (was_manual) {
        dialog_api?.showMessageBox?.({
          type: 'error',
          title: 'Update Check Failed',
          message: err?.message || 'Unable to reach the update server.',
        });
      }
    });

    const is_firstrun =
      Array.isArray(argv) && argv.includes('--squirrel-firstrun');
    const initial_delay = is_firstrun ? firstrun_delay_ms : startup_delay_ms;

    startup_timer = setTimeout(() => {
      run_check({ manual: false });
      interval_timer = setInterval(() => {
        run_check({ manual: false });
      }, check_interval_ms);
    }, initial_delay);

    return true;
  }

  function check_for_updates() {
    return run_check({ manual: true });
  }

  function dispose() {
    clearTimeout(startup_timer);
    clearInterval(interval_timer);
    startup_timer = null;
    interval_timer = null;
  }

  return {
    start,
    check_for_updates,
    dispose,
  };
}

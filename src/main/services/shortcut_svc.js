export function create_shortcut_svc({
  global_shortcut,
  on_trigger = null,
} = {}) {
  let active_accelerator = 'off';
  let status = {
    accelerator: 'off',
    registered: false,
    error: '',
  };

  function unregister_active() {
    if (active_accelerator && active_accelerator !== 'off') {
      try {
        global_shortcut?.unregister?.(active_accelerator);
      } catch {
        // Ignore teardown errors when app is shutting down
      }
    }
    active_accelerator = 'off';
  }

  function apply(raw_accelerator = 'off') {
    unregister_active();

    const accel =
      typeof raw_accelerator === 'string' && raw_accelerator.trim()
        ? raw_accelerator.trim()
        : 'off';

    if (accel === 'off') {
      status = { accelerator: 'off', registered: false, error: '' };
      return status;
    }

    if (typeof global_shortcut?.register !== 'function') {
      status = {
        accelerator: accel,
        registered: false,
        error: 'Global shortcuts unavailable',
      };
      return status;
    }

    try {
      const ok = Boolean(
        global_shortcut.register(accel, () => {
          on_trigger?.();
        }),
      );

      if (ok) {
        active_accelerator = accel;
        status = { accelerator: accel, registered: true, error: '' };
      } else {
        status = {
          accelerator: accel,
          registered: false,
          error: `${accel} is already used by another app`,
        };
      }
    } catch (err) {
      status = {
        accelerator: accel,
        registered: false,
        error: err?.message || `Failed to register ${accel}`,
      };
    }

    return status;
  }

  function get_status() {
    return { ...status };
  }

  function dispose() {
    unregister_active();
    status = { accelerator: 'off', registered: false, error: '' };
  }

  return { apply, get_status, dispose };
}

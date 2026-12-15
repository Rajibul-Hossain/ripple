import { useCallback, useEffect, useState } from 'react';
import { clone_default_pins } from '../../shared/launcher_presets.js';

export async function fetch_launchers_safe(api) {
  if (!api?.get_launchers) return clone_default_pins();
  try {
    const res = await api.get_launchers();
    return Array.isArray(res) ? res : clone_default_pins();
  } catch {
    return clone_default_pins();
  }
}

export async function mutate_launchers_safe(fn, fallback_err) {
  if (typeof fn !== 'function') {
    return { ok: false, pins: null, error: fallback_err };
  }
  try {
    const res = await fn();
    if (!res || typeof res !== 'object') {
      return { ok: false, pins: null, error: fallback_err };
    }
    return {
      ok: Boolean(res.ok),
      pins: Array.isArray(res.pins) ? res.pins : null,
      error: typeof res.error === 'string' ? res.error : '',
    };
  } catch (err) {
    return { ok: false, pins: null, error: err?.message || fallback_err };
  }
}

export function use_launchers() {
  const [pins, set_pins] = useState(() => clone_default_pins());
  const [busy, set_busy] = useState(false);
  const [err, set_err] = useState('');

  useEffect(() => {
    let active = true;
    fetch_launchers_safe(window.ripple).then((list) => {
      if (active) set_pins(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const add_pin = useCallback(async (payload) => {
    set_busy(true);
    set_err('');
    const res = await mutate_launchers_safe(
      () => window.ripple?.add_launcher(payload),
      'Could not add launcher pin',
    );
    if (res.pins) set_pins(res.pins);
    if (!res.ok) set_err(res.error || 'Could not add launcher pin');
    set_busy(false);
    return res;
  }, []);

  const remove_pin = useCallback(async (id) => {
    set_busy(true);
    set_err('');
    const res = await mutate_launchers_safe(
      () => window.ripple?.remove_launcher(id),
      'Could not remove pin',
    );
    if (res.pins) set_pins(res.pins);
    if (!res.ok && res.error) set_err(res.error);
    set_busy(false);
    return res;
  }, []);

  const move_pin = useCallback(async (id, delta) => {
    set_busy(true);
    set_err('');
    const res = await mutate_launchers_safe(
      () => window.ripple?.move_launcher(id, delta),
      'Could not reorder pin',
    );
    if (res.pins) set_pins(res.pins);
    set_busy(false);
    return res;
  }, []);

  const reset_pins = useCallback(async () => {
    set_busy(true);
    set_err('');
    const res = await mutate_launchers_safe(
      () => window.ripple?.reset_launchers(),
      'Could not reset pins',
    );
    if (res.pins) set_pins(res.pins);
    set_busy(false);
    return res;
  }, []);

  return {
    pins,
    busy,
    err,
    set_err,
    add_pin,
    remove_pin,
    move_pin,
    reset_pins,
  };
}

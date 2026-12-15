import { useCallback, useEffect, useState } from 'react';

export const empty_battery = Object.freeze({
  supported: false,
  level: null,
  charging: false,
});

export function normalize_battery(raw) {
  if (!raw || typeof raw !== 'object' || !Number.isFinite(raw.level)) {
    return { ...empty_battery };
  }
  const clamped = Math.max(0, Math.min(1, raw.level));
  return {
    supported: true,
    level: Math.round(clamped * 100),
    charging: Boolean(raw.charging),
  };
}

export function format_battery_label(bat) {
  if (!bat?.supported || !Number.isFinite(bat.level)) return '--%';
  return `${bat.level}%`;
}

export function is_low_battery(bat, { enabled = true, threshold = 20 } = {}) {
  if (!enabled || !bat?.supported || !Number.isFinite(bat.level)) return false;
  if (bat.charging) return false;
  return bat.level <= threshold;
}

export function should_show_battery_alert(
  bat,
  { enabled = true, threshold = 20, dismissed = false } = {},
) {
  if (dismissed) return false;
  return is_low_battery(bat, { enabled, threshold });
}

export function use_battery({
  low_battery_alerts = true,
  threshold = 20,
} = {}) {
  const [battery, set_battery] = useState(() => ({ ...empty_battery }));
  const [dismissed, set_dismissed] = useState(false);

  useEffect(() => {
    const get_battery = globalThis.navigator?.getBattery;
    if (typeof get_battery !== 'function') return undefined;

    let active = true;
    let mgr = null;

    const sync = () => {
      if (!active || !mgr) return;
      const next = normalize_battery(mgr);
      set_battery(next);
      if (
        next.charging ||
        (Number.isFinite(next.level) && next.level > threshold)
      ) {
        set_dismissed(false);
      }
    };

    get_battery
      .call(globalThis.navigator)
      .then((res) => {
        if (!active || !res) return;
        mgr = res;
        sync();
        mgr.addEventListener('levelchange', sync);
        mgr.addEventListener('chargingchange', sync);
      })
      .catch(() => {
        if (active) set_battery({ ...empty_battery });
      });

    return () => {
      active = false;
      if (mgr) {
        mgr.removeEventListener('levelchange', sync);
        mgr.removeEventListener('chargingchange', sync);
      }
    };
  }, [threshold]);

  const dismiss_alert = useCallback(() => set_dismissed(true), []);
  const is_low = is_low_battery(battery, {
    enabled: low_battery_alerts,
    threshold,
  });
  const show_alert = should_show_battery_alert(battery, {
    enabled: low_battery_alerts,
    threshold,
    dismissed,
  });

  return {
    battery,
    label: format_battery_label(battery),
    is_low,
    show_alert,
    dismiss_alert,
  };
}

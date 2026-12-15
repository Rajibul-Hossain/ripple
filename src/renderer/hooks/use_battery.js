import { useCallback, useEffect, useRef, useState } from 'react';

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

export function detect_battery_event(prev, next, full_notified = false) {
  if (!next?.supported) {
    return { event: null, clear_event: true, full_notified: false };
  }

  const is_full =
    next.charging && Number.isFinite(next.level) && next.level >= 100;

  if (!prev?.supported) {
    return { event: null, clear_event: false, full_notified: is_full };
  }

  if (!next.charging) {
    return { event: null, clear_event: prev.charging, full_notified: false };
  }

  if (is_full && !full_notified) {
    return {
      event: {
        kind: 'full_charge',
        label: 'Fully Charged',
        detail: '100%',
        level: 100,
        tab_id: 'dashboard',
        duration_ms: 3400,
      },
      clear_event: false,
      full_notified: true,
    };
  }

  if (!prev.charging && next.charging) {
    return {
      event: {
        kind: 'charging',
        label: 'Charging',
        detail: format_battery_label(next),
        level: next.level,
        tab_id: 'dashboard',
        duration_ms: 2800,
      },
      clear_event: false,
      full_notified: false,
    };
  }

  return {
    event: null,
    clear_event: false,
    full_notified: is_full ? full_notified : false,
  };
}

export function use_battery({
  low_battery_alerts = true,
  threshold = 20,
} = {}) {
  const [battery, set_battery] = useState(() => ({ ...empty_battery }));
  const [dismissed, set_dismissed] = useState(false);
  const [power_event, set_power_event] = useState(null);

  const prev_ref = useRef(null);
  const full_notified_ref = useRef(false);
  const event_timer_ref = useRef(null);

  useEffect(() => {
    const get_battery = globalThis.navigator?.getBattery;
    if (typeof get_battery !== 'function') return undefined;

    let active = true;
    let mgr = null;

    const clear_power_event = () => {
      clearTimeout(event_timer_ref.current);
      event_timer_ref.current = null;
      set_power_event(null);
    };

    const sync = () => {
      if (!active || !mgr) return;
      const next = normalize_battery(mgr);
      const res = detect_battery_event(
        prev_ref.current,
        next,
        full_notified_ref.current,
      );

      prev_ref.current = next;
      full_notified_ref.current = res.full_notified;
      set_battery(next);

      if (
        next.charging ||
        (Number.isFinite(next.level) && next.level > threshold)
      ) {
        set_dismissed(false);
      }

      if (res.clear_event) {
        clear_power_event();
      } else if (res.event) {
        clearTimeout(event_timer_ref.current);
        set_power_event({ ...res.event, id: Date.now() });
        event_timer_ref.current = setTimeout(() => {
          if (active) set_power_event(null);
        }, res.event.duration_ms);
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
      clearTimeout(event_timer_ref.current);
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
    power_event,
  };
}

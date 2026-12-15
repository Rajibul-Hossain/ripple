import { useEffect, useState } from 'react';

function resolve_tz(timezone) {
  if (typeof timezone !== 'string' || !timezone.trim()) return undefined;
  const tz = timezone.trim();
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return tz;
  } catch {
    return undefined;
  }
}

export function format_clock_parts(
  date,
  { time_format = '12h', timezone = '' } = {},
) {
  const is_24h = time_format === '24h';
  const tz = resolve_tz(timezone);

  const time_opts = is_24h
    ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: tz }
    : { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: tz };

  const parts = new Intl.DateTimeFormat('en-US', time_opts).formatToParts(date);
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  const period = is_24h
    ? ''
    : (parts.find((p) => p.type === 'dayPeriod')?.value ?? '').toUpperCase();

  const time = `${hour}:${minute}`;
  const pill_time = period ? `${time} ${period}` : time;

  const date_label = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: tz,
  }).format(date);

  return { time, period, pill_time, date_label };
}

export function use_clock({ time_format = '12h', timezone = '' } = {}) {
  const [clock, set_clock] = useState(() =>
    format_clock_parts(new Date(), { time_format, timezone }),
  );

  useEffect(() => {
    const sync = () => {
      const next = format_clock_parts(new Date(), { time_format, timezone });
      set_clock((prev) => {
        if (
          prev.time === next.time &&
          prev.period === next.period &&
          prev.date_label === next.date_label
        ) {
          return prev;
        }
        return next;
      });
    };

    sync();
    const timer = setInterval(sync, 1000);
    return () => clearInterval(timer);
  }, [time_format, timezone]);

  return clock;
}

import { describe, expect, it } from 'vitest';
import { format_clock_parts } from '../../src/renderer/hooks/use_clock.js';

describe('format_clock_parts', () => {
  it('shifts both time and calendar date accurately across IANA timezones', () => {
    const sample = new Date('2026-12-15T20:30:00Z');

    const ny = format_clock_parts(sample, {
      time_format: '12h',
      timezone: 'America/New_York',
    });
    expect(ny).toEqual({
      time: '3:30',
      period: 'PM',
      pill_time: '3:30 PM',
      date_label: 'Tuesday, Dec 15',
    });

    const kolkata = format_clock_parts(sample, {
      time_format: '12h',
      timezone: 'Asia/Kolkata',
    });
    expect(kolkata).toEqual({
      time: '2:00',
      period: 'AM',
      pill_time: '2:00 AM',
      date_label: 'Wednesday, Dec 16',
    });

    const tokyo = format_clock_parts(sample, {
      time_format: '24h',
      timezone: 'Asia/Tokyo',
    });
    expect(tokyo).toEqual({
      time: '05:30',
      period: '',
      pill_time: '05:30',
      date_label: 'Wednesday, Dec 16',
    });
  });

  it('uses 00:xx instead of 24:xx at midnight in 24h mode', () => {
    const midnight = new Date('2026-12-15T00:05:00Z');
    const res = format_clock_parts(midnight, {
      time_format: '24h',
      timezone: 'UTC',
    });

    expect(res.time).toBe('00:05');
    expect(res.period).toBe('');
    expect(res.pill_time).toBe('00:05');
  });

  it('falls back cleanly to system timezone when given an invalid timezone name', () => {
    const sample = new Date('2026-12-15T12:00:00Z');
    const res = format_clock_parts(sample, {
      time_format: '12h',
      timezone: 'Mars/Olympus',
    });

    expect(res.time).toMatch(/^\d{1,2}:\d{2}$/);
    expect(res.date_label.length).toBeGreaterThan(5);
  });
});

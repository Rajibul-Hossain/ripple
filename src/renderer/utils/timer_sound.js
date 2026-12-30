let shared_ctx = null;

function get_audio_ctx() {
  const Ctor =
    globalThis.AudioContext || globalThis.webkitAudioContext || null;
  if (!Ctor) return null;
  if (!shared_ctx || shared_ctx.state === 'closed') {
    shared_ctx = new Ctor();
  }
  if (shared_ctx.state === 'suspended') {
    shared_ctx.resume().catch(() => {});
  }
  return shared_ctx;
}

function play_tone(ctx, freq, start_time, duration, peak_gain) {
  const osc = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const gain = ctx.createGain();
  const harm_gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, start_time);

  harmonic.type = 'triangle';
  harmonic.frequency.setValueAtTime(freq * 2, start_time);

  gain.gain.setValueAtTime(0.0001, start_time);
  gain.gain.exponentialRampToValueAtTime(peak_gain, start_time + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, start_time + duration);

  harm_gain.gain.setValueAtTime(0.0001, start_time);
  harm_gain.gain.exponentialRampToValueAtTime(
    peak_gain * 0.22,
    start_time + 0.015,
  );
  harm_gain.gain.exponentialRampToValueAtTime(
    0.0001,
    start_time + duration * 0.72,
  );

  osc.connect(gain);
  harmonic.connect(harm_gain);
  harm_gain.connect(gain);
  gain.connect(ctx.destination);

  osc.start(start_time);
  harmonic.start(start_time);
  osc.stop(start_time + duration + 0.02);
  harmonic.stop(start_time + duration + 0.02);
}

export function play_timer_chime(kind = 'timer') {
  try {
    const ctx = get_audio_ctx();
    if (!ctx) return;

    const now = ctx.currentTime + 0.02;

    if (kind === 'break') {
      play_tone(ctx, 587.33, now, 0.42, 0.14);
      play_tone(ctx, 880.0, now + 0.14, 0.55, 0.13);
      return;
    }

    play_tone(ctx, 659.25, now, 0.36, 0.15);
    play_tone(ctx, 783.99, now + 0.13, 0.38, 0.14);
    play_tone(ctx, 1046.5, now + 0.27, 0.68, 0.15);
  } catch {
    // Audio playback unavailable in restricted contexts.
  }
}
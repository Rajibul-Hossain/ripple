import { useCallback, useEffect, useRef, useState } from 'react';
import {
  compute_selection_rect,
  crop_image_region,
  distance_between,
  render_vision_frame,
  should_record_point,
  spawn_sparkles,
} from './lasso_engine.js';
import './vision_overlay.css';

const SNAP_HOLD_MS = 260;
const FLY_DURATION_MS = 340;

export default function VisionOverlay() {
  const [session, set_session] = useState(null);
  const [phase, set_phase] = useState('idle');
  const [selection_rect, set_selection_rect] = useState(null);
  const [crop_preview_url, set_crop_preview_url] = useState(null);

  const canvas_ref = useRef(null);
  const image_ref = useRef(null);
  const points_ref = useRef([]);
  const particles_ref = useRef([]);
  const pointer_smooth_ref = useRef(null);
  const pointer_target_ref = useRef(null);
  const fade_alpha_ref = useRef(1);
  const phase_ref = useRef('idle');
  const raf_ref = useRef(null);
  const fly_timer_ref = useRef(null);

  useEffect(() => {
    phase_ref.current = phase;
  }, [phase]);

  const stop_loop = useCallback(() => {
    if (raf_ref.current) {
      cancelAnimationFrame(raf_ref.current);
      raf_ref.current = null;
    }
  }, []);

  const clear_canvas = useCallback(() => {
    const canvas = canvas_ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const reset_state = useCallback(() => {
    stop_loop();
    if (fly_timer_ref.current) {
      clearTimeout(fly_timer_ref.current);
      fly_timer_ref.current = null;
    }
    points_ref.current = [];
    particles_ref.current = [];
    pointer_smooth_ref.current = null;
    pointer_target_ref.current = null;
    fade_alpha_ref.current = 1;
    clear_canvas();
    set_selection_rect(null);
    set_crop_preview_url(null);
    set_phase('idle');
    set_session(null);
  }, [clear_canvas, stop_loop]);

  const handle_cancel = useCallback(() => {
    reset_state();
    window.ripple?.vision_cancel?.();
  }, [reset_state]);

  const ensure_loop = useCallback(() => {
    if (raf_ref.current) return;

    const tick = (now_ms) => {
      const canvas = canvas_ref.current;
      const ctx = canvas?.getContext('2d');

      // Critically-damped pointer follower keeps fast curves silk-smooth
      if (phase_ref.current === 'drawing' && pointer_target_ref.current) {
        const target = pointer_target_ref.current;
        const curr = pointer_smooth_ref.current || { x: target.x, y: target.y };
        const nx = curr.x + (target.x - curr.x) * 0.45;
        const ny = curr.y + (target.y - curr.y) * 0.45;
        const dx = nx - curr.x;
        const dy = ny - curr.y;
        const speed = Math.hypot(dx, dy);
        const next_pt = { x: nx, y: ny, speed };

        pointer_smooth_ref.current = next_pt;
        if (should_record_point(points_ref.current, next_pt)) {
          points_ref.current.push(next_pt);
          if (speed > 2) {
            spawn_sparkles(particles_ref.current, nx, ny, dx, dy, 2, false);
          }
        }
      } else if (
        phase_ref.current === 'snapped' ||
        phase_ref.current === 'flying'
      ) {
        fade_alpha_ref.current = Math.max(0, fade_alpha_ref.current - 0.11);
      }

      if (ctx) {
        const dpr = window.devicePixelRatio || 1;
        render_vision_frame(
          ctx,
          {
            points: points_ref.current,
            particles: particles_ref.current,
            fade_alpha: fade_alpha_ref.current,
            active_tip:
              phase_ref.current === 'drawing'
                ? pointer_smooth_ref.current
                : null,
          },
          now_ms,
          dpr,
        );
      }

      const keep_running =
        phase_ref.current === 'drawing' ||
        fade_alpha_ref.current > 0.01 ||
        particles_ref.current.length > 0;

      if (keep_running && phase_ref.current !== 'idle') {
        raf_ref.current = requestAnimationFrame(tick);
      } else {
        raf_ref.current = null;
      }
    };

    raf_ref.current = requestAnimationFrame(tick);
  }, []);

  useEffect(() => {
    if (!window.ripple?.on_vision_start) return undefined;

    const unsubscribe = window.ripple.on_vision_start((payload) => {
      stop_loop();
      if (fly_timer_ref.current) {
        clearTimeout(fly_timer_ref.current);
        fly_timer_ref.current = null;
      }
      points_ref.current = [];
      particles_ref.current = [];
      pointer_smooth_ref.current = null;
      pointer_target_ref.current = null;
      fade_alpha_ref.current = 1;
      set_selection_rect(null);
      set_crop_preview_url(null);
      set_session(payload);
      set_phase('ready');
    });

    return () => {
      unsubscribe?.();
      reset_state();
    };
  }, [reset_state, stop_loop]);

  useEffect(() => {
    const canvas = canvas_ref.current;
    if (!canvas || !session) return undefined;

    const sync_canvas_size = () => {
      const dpr = window.devicePixelRatio || session.scale_factor || 1;
      const width = window.innerWidth;
      const height = window.innerHeight;

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      clear_canvas();
    };

    sync_canvas_size();
    window.addEventListener('resize', sync_canvas_size);
    return () => window.removeEventListener('resize', sync_canvas_size);
  }, [session, clear_canvas]);

  useEffect(() => {
    if (phase === 'idle') return undefined;

    const on_key_down = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handle_cancel();
      }
    };

    window.addEventListener('keydown', on_key_down);
    return () => window.removeEventListener('keydown', on_key_down);
  }, [phase, handle_cancel]);

  const handle_pointer_down = (e) => {
    if (phase !== 'ready' && phase !== 'snapped') return;

    if (e.button === 2) {
      e.preventDefault();
      handle_cancel();
      return;
    }
    if (e.button !== 0) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const start = { x: e.clientX, y: e.clientY, speed: 0 };
    points_ref.current = [start];
    pointer_smooth_ref.current = start;
    pointer_target_ref.current = start;
    fade_alpha_ref.current = 1;
    set_selection_rect(null);
    set_crop_preview_url(null);
    set_phase('drawing');
    phase_ref.current = 'drawing';
    spawn_sparkles(particles_ref.current, start.x, start.y, 0, 0, 6, true);
    ensure_loop();
  };

  const handle_pointer_move = (e) => {
    if (phase_ref.current !== 'drawing') return;
    pointer_target_ref.current = { x: e.clientX, y: e.clientY };
  };

  const handle_pointer_up = (e) => {
    if (phase_ref.current !== 'drawing') return;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const end_pt = { x: e.clientX, y: e.clientY, speed: 0 };
    if (
      points_ref.current.length === 0 ||
      distance_between(
        points_ref.current[points_ref.current.length - 1],
        end_pt,
      ) > 1
    ) {
      points_ref.current.push(end_pt);
    }

    const rect = compute_selection_rect(
      points_ref.current,
      window.innerWidth,
      window.innerHeight,
    );

    if (!rect) {
      points_ref.current = [];
      fade_alpha_ref.current = 0;
      set_phase('ready');
      phase_ref.current = 'ready';
      return;
    }

    const data_url = crop_image_region(
      image_ref.current,
      rect,
      window.innerWidth,
      window.innerHeight,
    );

    if (!data_url) {
      handle_cancel();
      return;
    }

    // Celebratory corner sparkle burst as the spotlight locks in
    spawn_sparkles(particles_ref.current, rect.x, rect.y, 0, 0, 5, true);
    spawn_sparkles(
      particles_ref.current,
      rect.x + rect.width,
      rect.y,
      0,
      0,
      5,
      true,
    );
    spawn_sparkles(
      particles_ref.current,
      rect.x,
      rect.y + rect.height,
      0,
      0,
      5,
      true,
    );
    spawn_sparkles(
      particles_ref.current,
      rect.x + rect.width,
      rect.y + rect.height,
      0,
      0,
      5,
      true,
    );

    set_selection_rect(rect);
    set_crop_preview_url(data_url);
    set_phase('snapped');
    phase_ref.current = 'snapped';
    ensure_loop();

    fly_timer_ref.current = setTimeout(() => {
      set_phase('flying');
      phase_ref.current = 'flying';

      fly_timer_ref.current = setTimeout(async () => {
        try {
          await window.ripple?.vision_submit_crop?.({ data_url, rect });
        } finally {
          reset_state();
        }
      }, FLY_DURATION_MS);
    }, SNAP_HOLD_MS);
  };

  if (!session || phase === 'idle') {
    return null;
  }

  const fly_style =
    selection_rect && phase === 'flying'
      ? {
          '--fly-tx': `${window.innerWidth * 0.5 - (selection_rect.x + selection_rect.width * 0.5)}px`,
          '--fly-ty': `${22 - (selection_rect.y + selection_rect.height * 0.5)}px`,
        }
      : undefined;

  return (
    <div
      className={`vision-root phase-${phase}`}
      onPointerDown={handle_pointer_down}
      onPointerMove={handle_pointer_move}
      onPointerUp={handle_pointer_up}
      onContextMenu={(e) => {
        e.preventDefault();
        handle_cancel();
      }}
    >
      <img
        ref={image_ref}
        className="vision-backdrop"
        src={session.frame_data_url}
        alt=""
        draggable={false}
      />

      <div className="vision-dimmer" />
      <div className="vision-edge-glow" aria-hidden="true" />
      <canvas ref={canvas_ref} className="vision-canvas" />

      {selection_rect && (
        <div
          className={`vision-spotlight ${phase === 'flying' ? 'is-flying' : ''}`}
          style={{
            left: `${selection_rect.x}px`,
            top: `${selection_rect.y}px`,
            width: `${selection_rect.width}px`,
            height: `${selection_rect.height}px`,
            ...fly_style,
          }}
        >
          {crop_preview_url && (
            <img
              className="vision-spotlight-preview"
              src={crop_preview_url}
              alt=""
              draggable={false}
            />
          )}
          <div className="vision-scan-sweep" aria-hidden="true" />
          <span className="vision-corner tl" />
          <span className="vision-corner tr" />
          <span className="vision-corner bl" />
          <span className="vision-corner br" />
        </div>
      )}

      <div className={`vision-hint ${phase !== 'ready' ? 'is-hidden' : ''}`}>
        <span className="vision-hint-dot" />
        <span>Circle or highlight anything on screen</span>
        <kbd>Esc</kbd>
      </div>
    </div>
  );
}

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { MoveHorizontal } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeSrc: string;
  afterSrc: string;
  beforeLabel?: string;
  afterLabel?: string;
}

export function BeforeAfterSlider({
  beforeSrc,
  afterSrc,
  beforeLabel = 'Stock Windows',
  afterLabel = 'With Ripple',
}: BeforeAfterSliderProps) {
  const container_ref = useRef<HTMLDivElement>(null);
  const dragging_ref = useRef(false);
  const [pos, set_pos] = useState(52);
  const [before_err, set_before_err] = useState(false);
  const [after_err, set_after_err] = useState(false);

  const update_from_client_x = (client_x: number) => {
    const el = container_ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((client_x - rect.left) / rect.width) * 100;
    set_pos(Math.max(4, Math.min(96, pct)));
  };

  const on_down = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging_ref.current = true;
    update_from_client_x(e.clientX);
  };

  const on_move = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging_ref.current) return;
    update_from_client_x(e.clientX);
  };

  const on_up = () => {
    dragging_ref.current = false;
  };

  const on_key = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') set_pos((p) => Math.max(4, p - 4));
    if (e.key === 'ArrowRight') set_pos((p) => Math.min(96, p + 4));
  };

  return (
    <div
      ref={container_ref}
      role="slider"
      tabIndex={0}
      aria-label="Compare stock Windows desktop with Ripple"
      aria-valuemin={4}
      aria-valuemax={96}
      aria-valuenow={Math.round(pos)}
      onKeyDown={on_key}
      onPointerDown={on_down}
      onPointerMove={on_move}
      onPointerUp={on_up}
      className="studio-bezel relative aspect-video w-full cursor-ew-resize overflow-hidden rounded-[28px] select-none touch-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2997ff]"
    >
      {/* After layer (Ripple) */}
      <div className="absolute inset-0 bg-[#0b0b0d]">
        {!after_err ? (
          <img
            src={afterSrc}
            alt={afterLabel}
            draggable={false}
            onError={() => set_after_err(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0f172a] to-[#0b0b0d] text-xs font-mono text-white/50">
            Drop capture at public{afterSrc}
          </div>
        )}
      </div>

      {/* Before layer (Stock Windows), clipped cleanly */}
      <div
        className="absolute inset-0 bg-[#141418]"
        style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
      >
        {!before_err ? (
          <img
            src={beforeSrc}
            alt={beforeLabel}
            draggable={false}
            onError={() => set_before_err(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1f2937] to-[#111827] text-xs font-mono text-white/50">
            Drop capture at public{beforeSrc}
          </div>
        )}
      </div>

      {/* Corner pills */}
      <span className="pointer-events-none absolute top-4 left-4 rounded-full border border-white/15 bg-black/60 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur-md">
        {beforeLabel}
      </span>
      <span className="pointer-events-none absolute top-4 right-4 rounded-full border border-[#2997ff]/35 bg-[#2997ff]/20 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
        {afterLabel}
      </span>

      {/* Divider line & draggable handle */}
      <div
        className="pointer-events-none absolute inset-y-0 w-[1.5px] bg-white/80 shadow-[0_0_16px_rgba(255,255,255,0.6)]"
        style={{ left: `${pos}%` }}
      >
        <div className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-black/75 text-white shadow-[0_8px_24px_rgba(0,0,0,0.6)] backdrop-blur-xl">
          <MoveHorizontal size={16} />
        </div>
      </div>
    </div>
  );
}

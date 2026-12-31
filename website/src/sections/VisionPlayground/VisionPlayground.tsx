import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { Check, Copy, RotateCcw, ScanSearch } from 'lucide-react';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';

interface Point {
  x: number;
  y: number;
}

interface TargetZone {
  id: string;
  label: string;
  cx: number;
  cy: number;
  swatches: string[];
  ocr: string[];
  action: string;
}

const TARGETS: TargetZone[] = [
  {
    id: 'code',
    label: 'C# Native Helper Snippet',
    cx: 0.27,
    cy: 0.48,
    swatches: ['#0F172A', '#38BDF8', '#818CF8', '#E2E8F0', '#1E293B'],
    ocr: ['IAudioEndpointVolumeCallback', 'ripple_helper.exe', '0% idle CPU'],
    action: 'Explain Code in Gemini',
  },
  {
    id: 'media',
    label: 'SMTC Album Card',
    cx: 0.72,
    cy: 0.42,
    swatches: ['#18181B', '#2997FF', '#F43F5E', '#A855F7', '#F5F5F7'],
    ocr: ['Spotify.exe', 'SMTC Active', '48kHz Stereo'],
    action: 'Search Visuals in Google Lens',
  },
  {
    id: 'color',
    label: 'Notch Geometry Spec',
    cx: 0.52,
    cy: 0.78,
    swatches: ['#0B0B0D', '#2997FF', '#10B981', '#F59E0B', '#303036'],
    ocr: ['#2997FF', 'y = 0px', 'ConsentStore: Mic/Cam'],
    action: 'Copy Palette & Drop to Shelf',
  },
];

export function VisionPlayground() {
  const canvas_ref = useRef<HTMLCanvasElement>(null);
  const pts_ref = useRef<Point[]>([]);
  const drawing_ref = useRef(false);

  const [result, set_result] = useState<TargetZone | null>(null);
  const [copied, set_copied] = useState<string | null>(null);

  const clear_canvas = () => {
    const cvs = canvas_ref.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, cvs.width, cvs.height);
    pts_ref.current = [];
    set_result(null);
  };

  useEffect(() => {
    const cvs = canvas_ref.current;
    if (!cvs) return;
    const resize = () => {
      const rect = cvs.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cvs.width = Math.round(rect.width * dpr);
      cvs.height = Math.round(rect.height * dpr);
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const draw_path = (pts: Point[], closed: boolean) => {
    const cvs = canvas_ref.current;
    if (!cvs || pts.length < 2) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    const dpr = cvs.width / cvs.getBoundingClientRect().width;
    ctx.clearRect(0, 0, cvs.width, cvs.height);
    ctx.save();
    ctx.scale(dpr, dpr);

    if (closed) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(0, 0, cvs.width / dpr, cvs.height / dpr);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }

    const grad = ctx.createLinearGradient(
      0,
      0,
      cvs.width / dpr,
      cvs.height / dpr,
    );
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.5, '#818cf8');
    grad.addColorStop(1, '#2997ff');

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      const my = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    if (closed) ctx.closePath();

    ctx.strokeStyle = grad;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(56, 189, 248, 0.75)';
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.restore();
  };

  const get_pt = (e: PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const on_down = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing_ref.current = true;
    set_result(null);
    pts_ref.current = [get_pt(e)];
  };

  const on_move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing_ref.current) return;
    pts_ref.current.push(get_pt(e));
    draw_path(pts_ref.current, false);
  };

  const on_up = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drawing_ref.current) return;
    drawing_ref.current = false;
    const pts = pts_ref.current;
    if (pts.length < 6) {
      clear_canvas();
      return;
    }

    draw_path(pts, true);

    const rect = e.currentTarget.getBoundingClientRect();
    const avg_x = pts.reduce((s, p) => s + p.x, 0) / pts.length / rect.width;
    const avg_y = pts.reduce((s, p) => s + p.y, 0) / pts.length / rect.height;

    let best = TARGETS[0];
    let min_d = Infinity;
    for (const t of TARGETS) {
      const d = Math.hypot(t.cx - avg_x, t.cy - avg_y);
      if (d < min_d) {
        min_d = d;
        best = t;
      }
    }
    set_result(best);
  };

  const copy_hex = (hex: string) => {
    navigator.clipboard?.writeText(hex).catch(() => {});
    set_copied(hex);
    setTimeout(() => set_copied(null), 1200);
  };

  return (
    <Section id="vision-playground" surface="dark">
      <Container size="wide">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Interactive Demo · Ripple Vision
            </p>
            <h2 className="type-h2 mt-2">Circle anything below to test it.</h2>
            <p className="type-lead mt-3">
              Drag a circle around any card on this canvas to experience Ripple
              Vision&apos;s lasso cutout, instant hex quantization, and offline
              WinRT OCR chips.
            </p>
          </div>
          {result && (
            <button
              type="button"
              onClick={clear_canvas}
              className="inline-flex items-center gap-2 self-start rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-white/80 hover:bg-white/10"
            >
              <RotateCcw size={13} /> Reset canvas
            </button>
          )}
        </div>

        <div className="win-wallpaper relative mt-10 h-[440px] sm:h-[480px] overflow-hidden rounded-[24px] border border-white/10 select-none">
          {/* Background interactive targets */}
          <div className="pointer-events-none absolute inset-0 grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 sm:p-10">
            <div className="rounded-2xl border border-white/10 bg-[#0d1117]/90 p-5 font-mono text-xs text-slate-300">
              <p className="text-[11px] text-sky-400">
                native/helper/audio_monitor.cs
              </p>
              <pre className="mt-3 overflow-hidden text-[11px] leading-relaxed text-slate-300/90">
                {`class VolumeWatcher : IAudioEndpointVolumeCallback {
  public void OnNotify(IntPtr data) {
    EmitJson("volume", GetMasterScalar());
  }
}`}
              </pre>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#141418]/90 p-5">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600" />
                <div>
                  <p className="text-sm font-semibold text-white">
                    SMTC Media Session
                  </p>
                  <p className="text-xs text-white/55">
                    48kHz Stereo · Peak Metering Active
                  </p>
                </div>
              </div>
              <div className="mt-6 flex items-end gap-1.5 h-8">
                {[40, 85, 60, 95, 50, 75, 90, 45].map((h, i) => (
                  <span
                    key={i}
                    className="flex-1 rounded-full bg-sky-400/75"
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
            </div>

            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-black/55 px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="text-xs text-white/80">
                  ConsentStore Privacy Monitor · Notch Mode y = 0px
                </span>
              </div>
              <span className="font-mono text-xs text-sky-400">#2997FF</span>
            </div>
          </div>

          {/* Drawing Canvas */}
          <canvas
            ref={canvas_ref}
            onPointerDown={on_down}
            onPointerMove={on_move}
            onPointerUp={on_up}
            className="absolute inset-0 z-10 h-full w-full cursor-crosshair touch-none"
          />

          {/* Floating hint before first draw */}
          {!result && (
            <div className="pointer-events-none absolute bottom-5 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white/15 bg-black/70 px-4 py-1.5 text-xs text-white/85 backdrop-blur-md">
              <span className="inline-flex items-center gap-2">
                <ScanSearch size={13} className="text-sky-400" />
                Click and drag to circle any card
              </span>
            </div>
          )}

          {/* Extracted Vision Drawer */}
          <AnimatePresence>
            {result && (
              <m.div
                initial={{ opacity: 0, y: 18, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                className="island-pill absolute bottom-5 left-1/2 z-20 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 rounded-2xl border border-white/15 p-4 text-white"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-sky-400">
                    {result.label}
                  </span>
                  <span className="font-mono text-[11px] text-white/55">
                    {result.action}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {result.swatches.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => copy_hex(hex)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/8 px-2.5 py-1 font-mono text-[11px] hover:bg-white/15"
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-white/25"
                        style={{ backgroundColor: hex }}
                      />
                      {hex}
                      {copied === hex ? (
                        <Check size={11} className="text-emerald-400" />
                      ) : (
                        <Copy size={11} className="opacity-50" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {result.ocr.map((chip) => (
                    <span
                      key={chip}
                      className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] text-white/85"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </m.div>
            )}
          </AnimatePresence>
        </div>
      </Container>
    </Section>
  );
}

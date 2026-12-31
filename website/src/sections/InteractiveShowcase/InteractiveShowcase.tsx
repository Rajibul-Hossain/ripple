import { useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  Camera,
  Clipboard,
  Mic,
  Music,
  Pause,
  Play,
  ScanSearch,
  Search,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';

type IslandMode = 'pill' | 'media' | 'hud' | 'vision' | 'clipboard' | 'lookup';
type ShellStyle = 'pill' | 'notch';

const MODES: { id: IslandMode; label: string }[] = [
  { id: 'pill', label: 'Idle + Privacy' },
  { id: 'media', label: 'Media' },
  { id: 'hud', label: 'Hardware HUD' },
  { id: 'vision', label: 'Ripple Vision' },
  { id: 'clipboard', label: 'Clipboard' },
  { id: 'lookup', label: 'Lookup' },
];

const SPRING = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 30,
  mass: 0.8,
};

export function InteractiveShowcase() {
  const [mode, set_mode] = useState<IslandMode>('media');
  const [shell, set_shell] = useState<ShellStyle>('pill');
  const [playing, set_playing] = useState(true);
  const [vol, set_vol] = useState(72);

  const is_notch = shell === 'notch';

  return (
    <Section id="interactive" surface="dark">
      <Container size="wide">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="type-h2">Fluid by design.</h2>
          <p className="type-lead mt-4">
            Switch between Pill Mode and Notch Mode, then explore how Ripple
            adapts across live activities.
          </p>
        </div>

        <div className="mt-8 flex flex-col items-center gap-4">
          <div className="inline-flex rounded-full border border-white/10 bg-[#151518] p-1">
            {(['pill', 'notch'] as const).map((st) => {
              const active = shell === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => set_shell(st)}
                  className={`relative rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'text-[#0b0b0d]'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  {active && (
                    <m.span
                      layoutId="shell-style-pill"
                      transition={SPRING}
                      className="absolute inset-0 rounded-full bg-white"
                    />
                  )}
                  <span className="relative z-10">
                    {st === 'pill' ? 'Pill Mode' : 'Notch Mode'}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className="flex flex-wrap justify-center gap-1.5"
            role="tablist"
            aria-label="Ripple interface states"
          >
            {MODES.map((item) => {
              const active = item.id === mode;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => set_mode(item.id)}
                  className={`relative rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition-colors ${
                    active
                      ? 'text-[#0b0b0d]'
                      : 'text-[var(--text-secondary)] hover:text-white'
                  }`}
                >
                  {active && (
                    <m.span
                      layoutId="showcase-tab-pill"
                      transition={SPRING}
                      className="absolute inset-0 rounded-full bg-white"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={`win-wallpaper relative mt-10 flex min-h-[430px] flex-col items-center justify-between overflow-hidden rounded-[24px] border border-white/10 px-6 pb-6 sm:px-10 sm:pb-8 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.8)] ${
            is_notch ? 'pt-0' : 'pt-6 sm:pt-8'
          }`}
        >
          <m.div
            layout
            transition={SPRING}
            className={`island-pill relative z-10 overflow-hidden border border-white/12 text-white ${
              is_notch ? 'border-t-0' : ''
            }`}
            style={{
              borderRadius: is_notch
                ? '0 0 26px 26px'
                : mode === 'pill' || mode === 'hud'
                  ? 999
                  : 26,
            }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {mode === 'pill' && (
                <m.div
                  key="pill"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex h-10 w-60 items-center justify-between px-4"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#2997ff]" />
                    <span className="text-xs font-medium text-white/90">
                      Ripple
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span
                      title="Camera active"
                      className="inline-flex items-center gap-1 text-[11px] text-emerald-400"
                    >
                      <Camera size={12} />
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    </span>
                    <span
                      title="Microphone active"
                      className="inline-flex items-center gap-1 text-[11px] text-amber-400"
                    >
                      <Mic size={12} />
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                    </span>
                  </div>
                </m.div>
              )}

              {mode === 'media' && (
                <m.div
                  key="media"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.2 }}
                  className="w-[320px] sm:w-[380px] p-5"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#2997ff]">
                      <Music size={20} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        Now Playing
                      </p>
                      <p className="truncate text-xs text-white/60">
                        Windows SMTC Session
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="Previous track"
                        className="rounded-full p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
                      >
                        <SkipBack size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label={playing ? 'Pause' : 'Play'}
                        onClick={() => set_playing((v) => !v)}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-black hover:bg-white/90"
                      >
                        {playing ? <Pause size={14} /> : <Play size={14} />}
                      </button>
                      <button
                        type="button"
                        aria-label="Next track"
                        className="rounded-full p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
                      >
                        <SkipForward size={16} />
                      </button>
                    </div>
                  </div>
                </m.div>
              )}

              {mode === 'hud' && (
                <m.div
                  key="hud"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex h-11 w-[290px] sm:w-[340px] items-center gap-3 px-4"
                >
                  <Volume2 size={15} className="shrink-0 text-[#2997ff]" />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={vol}
                    aria-label="Preview volume level"
                    onChange={(e) => set_vol(Number(e.target.value))}
                    className="h-1.5 flex-1 cursor-pointer accent-[#2997ff]"
                  />
                  <span className="w-8 text-right font-mono text-xs text-white/80">
                    {vol}%
                  </span>
                </m.div>
              )}

              {mode === 'vision' && (
                <m.div
                  key="vision"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.2 }}
                  className="w-[320px] sm:w-[400px] p-5"
                >
                  <div className="mb-3 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#2997ff]">
                      <ScanSearch size={14} />
                      Ripple Vision · Alt + Shift + V
                    </span>
                    <span className="font-mono text-[11px] text-white/50">
                      WinRT OCR
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {[
                      '#0B0B0D',
                      '#2997FF',
                      '#6366F1',
                      '#F5F5F7',
                      '#303036',
                    ].map((hex) => (
                      <span
                        key={hex}
                        title={hex}
                        className="h-6 flex-1 rounded-lg border border-white/15"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                    {[
                      'Google Lens',
                      'Ask Gemini',
                      'Copy OCR',
                      'Send to Shelf',
                    ].map((act) => (
                      <span
                        key={act}
                        className="rounded-full bg-white/10 px-2.5 py-1 text-white/85"
                      >
                        {act}
                      </span>
                    ))}
                  </div>
                </m.div>
              )}

              {mode === 'clipboard' && (
                <m.div
                  key="clipboard"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.2 }}
                  className="w-[320px] sm:w-[400px] p-5"
                >
                  <div className="mb-3 flex items-center gap-2 text-xs font-medium text-white/60">
                    <Clipboard size={14} />
                    <span>Clipboard History</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="rounded-xl bg-white/8 px-3.5 py-2.5 font-mono text-white/90">
                      npm run build
                    </div>
                    <div className="rounded-xl bg-white/5 px-3.5 py-2.5 text-white/70">
                      https://github.com/Rajibul-Hossain/ripple
                    </div>
                  </div>
                </m.div>
              )}

              {mode === 'lookup' && (
                <m.div
                  key="lookup"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.2 }}
                  className="w-[320px] sm:w-[400px] p-5"
                >
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#2997ff]">
                      <Search size={14} />
                      Ripple Lookup
                    </span>
                    <span className="text-[11px] text-white/50">
                      3-Finger Hold
                    </span>
                  </div>
                  <p className="text-sm font-semibold">ephemeral</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/70">
                    adjective — lasting for a very short time; contextual
                    surfaces that appear only when needed.
                  </p>
                </m.div>
              )}
            </AnimatePresence>
          </m.div>

          <div className="mt-auto flex h-10 w-full max-w-md items-center justify-center gap-3 rounded-xl border border-white/10 bg-black/45 px-4 backdrop-blur-md">
            <span className="h-4 w-4 rounded-sm bg-[#2997ff]/80" />
            <span className="h-3.5 w-3.5 rounded-full bg-white/20" />
            <span className="h-3.5 w-3.5 rounded-sm bg-white/20" />
            <span className="h-3.5 w-3.5 rounded-sm bg-white/20" />
          </div>
        </div>
      </Container>
    </Section>
  );
}

import { useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { Clipboard, Music, Pause, Play, Search, SkipBack, SkipForward } from 'lucide-react';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';

type IslandMode = 'pill' | 'media' | 'clipboard' | 'lookup';

const MODES: { id: IslandMode; label: string }[] = [
  { id: 'pill', label: 'Compact Pill' },
  { id: 'media', label: 'Media' },
  { id: 'clipboard', label: 'Clipboard' },
  { id: 'lookup', label: 'Word Lookup' },
];

const SPRING = { type: 'spring' as const, stiffness: 380, damping: 32, mass: 0.8 };

export function InteractiveShowcase() {
  const [mode, set_mode] = useState<IslandMode>('media');
  const [playing, set_playing] = useState(true);

  return (
    <Section id="interactive" surface="dark">
      <Container size="wide">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="type-h2">Fluid by design.</h2>
          <p className="type-lead mt-4">
            Switch states below to feel how Ripple expands and contracts at the top of your Windows
            desktop.
          </p>
        </div>

        <div
          className="mt-10 flex flex-wrap justify-center gap-1.5"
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
                className={`relative rounded-full px-5 py-2 text-sm font-medium transition-colors ${
                  active ? 'text-[#0b0b0d]' : 'text-[var(--text-secondary)] hover:text-white'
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

        <div className="win-wallpaper relative mt-12 flex min-h-[420px] flex-col items-center justify-between overflow-hidden rounded-[24px] border border-white/10 p-6 sm:p-10 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.8)]">
          {/* Live Morphing Island */}
          <m.div
            layout
            transition={SPRING}
            className="island-pill relative z-10 overflow-hidden border border-white/12 text-white"
            style={{ borderRadius: mode === 'pill' ? 999 : 26 }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {mode === 'pill' && (
                <m.div
                  key="pill"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex h-10 w-52 items-center justify-between px-4"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-[#2997ff]" />
                    <span className="text-xs font-medium text-white/90">Ripple</span>
                  </div>
                  <div className="flex items-end gap-0.5 h-3">
                    <span className="w-0.5 h-2 rounded-full bg-[#2997ff] animate-pulse" />
                    <span className="w-0.5 h-3 rounded-full bg-[#2997ff]/80 animate-pulse" />
                    <span className="w-0.5 h-1.5 rounded-full bg-[#2997ff]/60 animate-pulse" />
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
                      <p className="truncate text-sm font-semibold">Now Playing</p>
                      <p className="truncate text-xs text-white/60">Windows Media Session</p>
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
                      git checkout -b website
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
                  <div className="mb-2 flex items-center gap-2 text-xs font-medium text-[#2997ff]">
                    <Search size={14} />
                    <span>Word Lookup</span>
                  </div>
                  <p className="text-sm font-semibold">ephemeral</p>
                  <p className="mt-1 text-xs leading-relaxed text-white/70">
                    adjective — lasting for a very short time; contextual surfaces that appear only
                    when needed.
                  </p>
                </m.div>
              )}
            </AnimatePresence>
          </m.div>

          {/* Subtle Windows 11 Taskbar Silhouette */}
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
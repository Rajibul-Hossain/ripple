import { useEffect, useState, type MouseEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { ArrowUpRight, X } from 'lucide-react';
import { VERIFIED_FEATURES } from '@/config/features';
import { fadeUpVariant, REVEAL_VIEWPORT } from '@/animations/presets';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';
import { DesktopFrame } from '@/components/showcase/DesktopFrame';

interface TabItem {
  id: string;
  name: string;
  desc: string;
  img: string;
}

interface ActiveModal {
  tab: TabItem;
  dx: number;
  dy: number;
}

const TEN_TABS: TabItem[] = [
  {
    id: 'now-playing',
    name: '01 · Now Playing',
    desc: 'Native Windows SMTC controls, album art with Deezer fallback, and real-time stereo equalizer.',
    img: '/screenshots/tabs/now-playing.png',
  },
  {
    id: 'dashboard',
    name: '02 · Dashboard',
    desc: 'Live 12h/24h clock, auto or custom-city weather, battery percentage, and low-battery alerts.',
    img: '/screenshots/tabs/dashboard.png',
  },
  {
    id: 'launchers',
    name: '03 · Launchers',
    desc: 'One-click desktop and web URI pins (Discord, Spotify, custom schemes) with reorder controls.',
    img: '/screenshots/tabs/launchers.png',
  },
  {
    id: 'search',
    name: '04 · Search',
    desc: 'Instant web search and direct URL launcher from anywhere via global shortcut.',
    img: '/screenshots/tabs/search.png',
  },
  {
    id: 'gemini',
    name: '05 · Gemini',
    desc: 'Embedded Gemini Web drawer powered by Electron WebContentsView with direct Vision handoff.',
    img: '/screenshots/tabs/gemini.png',
  },
  {
    id: 'clipboard',
    name: '06 · Clipboard',
    desc: 'Real-time clipboard history with external-copy pill toasts and one-click re-copy.',
    img: '/screenshots/tabs/clipboard.png',
  },
  {
    id: 'tasks',
    name: '07 · Tasks',
    desc: 'Lightweight inline task manager with completion tracking and one-click clear-completed.',
    img: '/screenshots/tabs/tasks.png',
  },
  {
    id: 'shelf',
    name: '08 · Shelf',
    desc: 'Magnetic top-edge Drop Shelf for files, folders, screenshots, and links with OS drag-out.',
    img: '/screenshots/tabs/shelf.png',
  },
  {
    id: 'settings',
    name: '09 · Settings',
    desc: 'Auto-saving layout, Notch Mode, themes, borders, shortcuts, displays, and updater controls.',
    img: '/screenshots/tabs/settings.png',
  },
  {
    id: 'vision',
    name: '10 · Vision',
    desc: 'Expanded Ripple Vision workspace with hex swatches, WinRT OCR, Gemini prompts, and Google Lens.',
    img: '/screenshots/tabs/vision.png',
  },
];

const OPEN_TRANSITION = {
  x: { type: 'spring' as const, stiffness: 175, damping: 24, mass: 1 },
  y: { type: 'spring' as const, stiffness: 175, damping: 24, mass: 1 },
  scale: { type: 'spring' as const, stiffness: 175, damping: 24, mass: 1 },
  opacity: { duration: 0.28, ease: [0.16, 1, 0.3, 1] as const },
};

const CLOSE_TRANSITION = {
  duration: 0.32,
  ease: [0.22, 1, 0.36, 1] as const,
};

export function FeaturesPage() {
  useDocumentMeta(
    'Features — Ripple',
    'Explore Ripple Vision, Ripple Lookup, Notch Mode, and all 10 tabs.',
  );
  const [modal, set_modal] = useState<ActiveModal | null>(null);

  const open_tab = (tab: TabItem, e: MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = rect.left + rect.width / 2 - window.innerWidth / 2;
    const dy = rect.top + rect.height / 2 - window.innerHeight / 2;
    set_modal({ tab, dx, dy });
  };

  useEffect(() => {
    if (!modal) return;
    const prev_overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const on_key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') set_modal(null);
    };
    window.addEventListener('keydown', on_key);

    return () => {
      document.body.style.overflow = prev_overflow;
      window.removeEventListener('keydown', on_key);
    };
  }, [modal]);

  return (
    <>
      <section className="hero-glow bg-[var(--bg-primary)] pt-32 pb-16 md:pt-40 md:pb-24">
        <Container size="narrow" className="text-center">
          <h1 className="type-display">Everything in one compact surface.</h1>
          <p className="type-lead mt-5">
            From Circle-to-Search and 3-finger Lookup to a 10-tab swipe carousel
            backed by a native C# Win32 helper.
          </p>
        </Container>
      </section>

      {VERIFIED_FEATURES.map((feat, idx) => (
        <Section
          key={feat.id}
          surface={
            feat.surface === 'dark'
              ? 'dark'
              : idx % 2 === 0
                ? 'secondary'
                : 'light'
          }
        >
          <Container size="wide">
            <m.div
              variants={fadeUpVariant}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="grid items-center gap-12 lg:grid-cols-12"
            >
              <div className="lg:col-span-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  {feat.eyebrow}
                </p>
                <h2 className="type-h2 mt-3">{feat.title}</h2>
                <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)]">
                  {feat.description}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {feat.detail}
                </p>
              </div>
              <div className="lg:col-span-7">
                <DesktopFrame
                  src={feat.mediaSrc}
                  alt={feat.mediaAlt}
                  placeholderNote={feat.placeholderNote}
                  aspect="wide"
                />
              </div>
            </m.div>
          </Container>
        </Section>
      ))}

      <Section surface="light">
        <Container size="wide">
          <h2 className="type-h2">10-Tab Swipe Carousel</h2>
          <p className="type-lead mt-3 max-w-2xl">
            Click any tab below to preview its workspace. Drag horizontally
            across the expanded island to switch between them.
          </p>

          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {TEN_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={(e) => open_tab(item, e)}
                className="group border-t border-[var(--border-subtle)] pt-5 text-left transition-all duration-200 hover:border-[var(--text-primary)] active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-primary)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">
                    {item.name}
                  </h3>
                  <ArrowUpRight
                    size={16}
                    className="text-[var(--text-secondary)] opacity-0 -translate-x-1 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0"
                  />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {item.desc}
                </p>
              </button>
            ))}
          </div>
        </Container>
      </Section>

      <AnimatePresence>
        {modal && (
          <m.div
            key="tab-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{
              opacity: 1,
              transition: { duration: 0.38, ease: [0.16, 1, 0.3, 1] },
            }}
            exit={{ opacity: 0, transition: CLOSE_TRANSITION }}
            onClick={() => set_modal(null)}
            className="glass-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8"
          >
            <m.div
              key={modal.tab.id}
              role="dialog"
              aria-modal="true"
              aria-labelledby="tab-modal-title"
              initial={{ opacity: 0, x: modal.dx, y: modal.dy, scale: 0.24 }}
              animate={{
                opacity: 1,
                x: 0,
                y: 0,
                scale: 1,
                transition: OPEN_TRANSITION,
              }}
              exit={{ opacity: 0, scale: 0.9, transition: CLOSE_TRANSITION }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel relative w-full max-w-4xl overflow-hidden rounded-[28px] p-5 sm:p-8"
            >
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <h3
                    id="tab-modal-title"
                    className="text-xl font-semibold text-[#1d1d1f]"
                  >
                    {modal.tab.name}
                  </h3>
                  <p className="mt-1 text-sm text-[#6e6e73]">
                    {modal.tab.desc}
                  </p>
                </div>

                <button
                  type="button"
                  aria-label="Close preview"
                  onClick={() => set_modal(null)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/6 text-[#1d1d1f] transition-colors hover:bg-black/12"
                >
                  <X size={18} />
                </button>
              </div>

              <DesktopFrame
                src={modal.tab.img}
                alt={`${modal.tab.name} screenshot`}
                placeholderNote={`Drop screenshot at public${modal.tab.img}`}
                aspect="wide"
              />
            </m.div>
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}

import { m } from 'motion/react';
import { VERIFIED_FEATURES } from '@/config/features';
import { fadeUpVariant, REVEAL_VIEWPORT } from '@/animations/presets';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';
import { DesktopFrame } from '@/components/showcase/DesktopFrame';

const TEN_TABS = [
  { name: '01 · Now Playing', desc: 'Native Windows SMTC controls, album art with Deezer fallback, and real-time stereo equalizer.' },
  { name: '02 · Dashboard', desc: 'Live 12h/24h clock, auto or custom-city weather, battery percentage, and low-battery alerts.' },
  { name: '03 · Launchers', desc: 'One-click desktop and web URI pins (Discord, Spotify, custom schemes) with reorder controls.' },
  { name: '04 · Search', desc: 'Instant web search and direct URL launcher from anywhere via global shortcut.' },
  { name: '05 · Gemini', desc: 'Embedded Gemini Web drawer powered by Electron WebContentsView with direct Vision handoff.' },
  { name: '06 · Clipboard', desc: 'Real-time clipboard history with external-copy pill toasts and one-click re-copy.' },
  { name: '07 · Tasks', desc: 'Lightweight inline task manager with completion tracking and one-click clear-completed.' },
  { name: '08 · Shelf', desc: 'Magnetic top-edge Drop Shelf for files, folders, screenshots, and links with OS drag-out.' },
  { name: '09 · Settings', desc: 'Auto-saving layout, Notch Mode, themes, borders, shortcuts, displays, and updater controls.' },
  { name: '10 · Vision', desc: 'Expanded Ripple Vision workspace with hex swatches, WinRT OCR, Gemini prompts, and Google Lens.' },
];

export function FeaturesPage() {
  useDocumentMeta('Features — Ripple', 'Explore Ripple Vision, Ripple Lookup, Notch Mode, and all 10 tabs.');

  return (
    <>
      <section className="hero-glow bg-[var(--bg-primary)] pt-32 pb-16 md:pt-40 md:pb-24">
        <Container size="narrow" className="text-center">
          <h1 className="type-display">Everything in one compact surface.</h1>
          <p className="type-lead mt-5">
            From Circle-to-Search and 3-finger Lookup to a 10-tab swipe carousel backed by a native
            C# Win32 helper.
          </p>
        </Container>
      </section>

      {VERIFIED_FEATURES.map((feat, idx) => (
        <Section key={feat.id} surface={feat.surface === 'dark' ? 'dark' : idx % 2 === 0 ? 'secondary' : 'light'}>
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
            Click and drag horizontally across the expanded island to switch between every built-in
            workspace.
          </p>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {TEN_TABS.map((item) => (
              <div key={item.name} className="border-t border-[var(--border-subtle)] pt-5">
                <h3 className="text-base font-semibold">{item.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </Section>
    </>
  );
}
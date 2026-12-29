import { m } from 'motion/react';
import { VERIFIED_FEATURES } from '@/config/features';
import { fadeUpVariant, REVEAL_VIEWPORT } from '@/animations/presets';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';
import { DesktopFrame } from '@/components/showcase/DesktopFrame';

const EXTRA_TABS = [
  { name: 'Dashboard', desc: 'Clock, weather, and quick status overview at a glance.' },
  { name: 'Tasks', desc: 'Lightweight checklist synced locally for active work sessions.' },
  { name: 'Launchers', desc: 'Preset and custom app/web launchers from the island.' },
  { name: 'Search & AI', desc: 'Quick web search and integrated AI panel without switching windows.' },
  { name: 'Drop Portal', desc: 'Drag files straight into the top edge to hold them on the shelf.' },
  { name: 'Battery & Hardware', desc: 'Native audio, brightness, privacy, and battery alerts.' },
];

export function FeaturesPage() {
  useDocumentMeta('Features — Ripple', 'Explore Ripple’s verified Windows desktop features.');

  return (
    <>
      <section className="hero-glow bg-[var(--bg-primary)] pt-32 pb-16 md:pt-40 md:pb-24">
        <Container size="narrow" className="text-center">
          <h1 className="type-display">Everything in one compact surface.</h1>
          <p className="type-lead mt-5">
            Every tab and overlay in Ripple is built for fast, low-friction Windows workflows.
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
          <h2 className="type-h2">Built-in modules</h2>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {EXTRA_TABS.map((item) => (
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
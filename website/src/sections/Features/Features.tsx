import { m } from 'motion/react';
import { VERIFIED_FEATURES } from '@/config/features';
import { fadeUpVariant, REVEAL_VIEWPORT } from '@/animations/presets';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';
import { DesktopFrame } from '@/components/showcase/DesktopFrame';

export function Features() {
  return (
    <Section id="features" surface="secondary">
      <Container size="wide" className="space-y-24 md:space-y-32">
        {VERIFIED_FEATURES.map((feat, idx) => {
          const is_rev = idx % 2 === 1;
          return (
            <m.div
              key={feat.id}
              variants={fadeUpVariant}
              initial="hidden"
              whileInView="visible"
              viewport={REVEAL_VIEWPORT}
              className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14"
            >
              <div className={`lg:col-span-5 ${is_rev ? 'lg:order-2' : ''}`}>
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                  {feat.eyebrow}
                </p>
                <h3 className="type-h3 mt-3">{feat.title}</h3>
                <p className="mt-4 text-base leading-relaxed text-[var(--text-secondary)]">
                  {feat.description}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {feat.detail}
                </p>
              </div>

              <div className={`lg:col-span-7 ${is_rev ? 'lg:order-1' : ''}`}>
                <DesktopFrame
                  src={feat.mediaSrc}
                  alt={feat.mediaAlt}
                  placeholderNote={feat.placeholderNote}
                  aspect="wide"
                />
              </div>
            </m.div>
          );
        })}
      </Container>
    </Section>
  );
}

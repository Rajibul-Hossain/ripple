import { m } from 'motion/react';
import { fadeUpVariant, REVEAL_VIEWPORT } from '@/animations/presets';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';

export function Introduction() {
  return (
    <Section surface="light">
      <Container size="narrow" className="text-center">
        <m.div
          variants={fadeUpVariant}
          initial="hidden"
          whileInView="visible"
          viewport={REVEAL_VIEWPORT}
        >
          <h2 className="type-h2">
            Meet a different kind of desktop experience.
          </h2>
          <p className="type-lead mt-6">
            Ripple brings a compact, contextual surface to the top of your
            Windows screen. Control media, reach your clipboard, drop files on a
            temporary shelf, or look up selected text without breaking focus or
            cluttering your taskbar.
          </p>
        </m.div>
      </Container>
    </Section>
  );
}

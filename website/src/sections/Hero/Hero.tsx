import { useRef } from 'react';
import { m, useScroll, useTransform } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { EASE_APPLE } from '@/animations/presets';
import { Container } from '@/components/layout/Container';
import { Button } from '@/components/buttons/Button';

const DEMO_VIDEO =
  'https://github.com/user-attachments/assets/73a1e727-4945-4532-a2f4-72196db82f7a';

export function Hero() {
  const stage_ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: stage_ref,
    offset: ['start end', 'center center'],
  });

  const frame_scale = useTransform(scrollYProgress, [0, 1], [0.92, 1]);
  const frame_y = useTransform(scrollYProgress, [0, 1], [36, 0]);
  const frame_opacity = useTransform(scrollYProgress, [0, 0.35], [0.65, 1]);

  return (
    <>
      <section className="hero-glow relative overflow-hidden bg-[var(--bg-primary)] pt-32 pb-20 md:pt-44 md:pb-28">
        <Container size="narrow" className="text-center">
          <m.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_APPLE }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/80 px-3.5 py-1 text-xs font-medium text-[var(--text-secondary)]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-primary)]" />
            <span>{BRAND.platformLabel}</span>
          </m.div>

          <m.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.05, ease: EASE_APPLE }}
            className="type-display text-[var(--text-primary)]"
          >
            {BRAND.tagline}
          </m.h1>

          <m.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.12, ease: EASE_APPLE }}
            className="type-lead mx-auto mt-6 max-w-xl"
          >
            {BRAND.subtagline}
          </m.p>

          <m.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.18, ease: EASE_APPLE }}
            className="mt-10 flex flex-wrap items-center justify-center gap-4"
          >
            <Button to="/download">Download Ripple</Button>
            <Button variant="secondary" href="#interactive">
              Try the island
              <ArrowRight size={15} />
            </Button>
          </m.div>
        </Container>
      </section>

      <section ref={stage_ref} data-surface="dark" className="stage-backdrop py-16 md:py-28">
        <Container size="wide">
          <m.div
            style={{ scale: frame_scale, y: frame_y, opacity: frame_opacity }}
            className="relative mx-auto overflow-hidden rounded-[24px] border border-white/10 bg-[#0d0d10] p-2 sm:p-3 shadow-[0_40px_100px_-20px_rgba(0,0,0,0.85)]"
          >
            <div className="relative aspect-video w-full overflow-hidden rounded-[16px] bg-black ring-1 ring-white/10">
              <video
                src={DEMO_VIDEO}
                autoPlay
                loop
                muted
                playsInline
                className="h-full w-full object-cover"
              />
            </div>
          </m.div>
        </Container>
      </section>
    </>
  );
}
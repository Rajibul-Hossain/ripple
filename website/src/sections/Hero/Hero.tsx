import { useEffect, useRef } from 'react';
import { m, useScroll, useTransform } from 'motion/react';
import { ArrowRight, Download } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { EASE_APPLE } from '@/animations/presets';
import { Container } from '@/components/layout/Container';
import { Button } from '@/components/buttons/Button';

const DEMO_VIDEO = '/videos/demo.mp4';
const DEMO_POSTER = '/screenshots/ripple-vision.png';

export function Hero() {
  const stage_ref = useRef<HTMLDivElement>(null);
  const video_ref = useRef<HTMLVideoElement>(null);

  const { scrollYProgress } = useScroll({
    target: stage_ref,
    offset: ['start end', 'center center'],
  });

  const frame_scale = useTransform(scrollYProgress, [0, 1], [0.93, 1]);
  const frame_y = useTransform(scrollYProgress, [0, 1], [32, 0]);
  const frame_opacity = useTransform(scrollYProgress, [0, 0.35], [0.7, 1]);

  useEffect(() => {
    const vid = video_ref.current;
    if (!vid) return;

    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          vid.play().catch(() => {});
        } else {
          vid.pause();
        }
      },
      { threshold: 0.25 },
    );

    obs.observe(vid);
    return () => obs.disconnect();
  }, []);

  return (
    <>
      <section className="hero-glow relative overflow-hidden bg-[var(--bg-primary)] pt-36 pb-20 md:pt-48 md:pb-28">
        <Container size="narrow" className="text-center">
          <m.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_APPLE }}
            className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-black/8 bg-white/80 px-4 py-1.5 text-xs font-medium text-[var(--text-secondary)] shadow-[0_2px_10px_rgba(0,0,0,0.04)] backdrop-blur-md"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--accent-primary)] opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--accent-primary)]" />
            </span>
            <span>{BRAND.platformLabel}</span>
            <span className="text-black/20">|</span>
            <span className="font-mono text-[11px] text-[var(--text-primary)]">
              v1.5.0
            </span>
          </m.div>

          <m.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.05, ease: EASE_APPLE }}
            className="type-display studio-heading-gradient pb-1"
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
            className="mt-10 flex flex-wrap items-center justify-center gap-3.5"
          >
            <Button to="/download">
              <Download size={15} />
              Download for Windows
            </Button>
            <Button variant="secondary" href="#vision-playground">
              Try Ripple Vision
              <ArrowRight size={15} />
            </Button>
          </m.div>

          <m.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.32 }}
            className="mt-6 text-xs text-[var(--text-secondary)]"
          >
            Open-source (GPL-3.0) · 0% idle CPU native C# helper · Press{' '}
            <kbd className="kbd-key mx-0.5">Ctrl</kbd>+
            <kbd className="kbd-key mx-0.5">K</kbd> to explore
          </m.p>
        </Container>
      </section>

      <section
        ref={stage_ref}
        data-surface="dark"
        className="studio-ambient-stage relative py-16 md:py-28"
      >
        <Container size="wide">
          <m.div
            style={{ scale: frame_scale, y: frame_y, opacity: frame_opacity }}
            className="studio-bezel relative mx-auto overflow-hidden rounded-[26px] p-2 sm:p-3"
          >
            <div className="relative aspect-video w-full overflow-hidden rounded-[18px] bg-black ring-1 ring-white/10">
              <video
                ref={video_ref}
                src={DEMO_VIDEO}
                poster={DEMO_POSTER}
                loop
                muted
                playsInline
                preload="metadata"
                className="h-full w-full object-cover"
              />
            </div>
          </m.div>
        </Container>
      </section>
    </>
  );
}

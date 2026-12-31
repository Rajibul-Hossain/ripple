import { useEffect, useRef } from 'react';
import { m } from 'motion/react';
import { VERIFIED_FEATURES } from '@/config/features';
import { fadeUpVariant, REVEAL_VIEWPORT } from '@/animations/presets';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';
import { DesktopFrame } from '@/components/showcase/DesktopFrame';
import { BeforeAfterSlider } from '@/components/showcase/BeforeAfterSlider';

const DEMO_VIDEO = '/videos/demo.mp4';
const DEMO_POSTER = '/screenshots/ripple-vision.png';

export function ShowcasePage() {
  useDocumentMeta(
    'Showcase — Ripple',
    'See Ripple in motion across Windows 10 and 11.',
  );
  const video_ref = useRef<HTMLVideoElement>(null);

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
      <section
        data-surface="dark"
        className="studio-ambient-stage pt-36 pb-16 md:pt-44 md:pb-24"
      >
        <Container size="narrow" className="text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            Showcase
          </p>
          <h1 className="type-display studio-heading-gradient mt-3 pb-1">
            Built to be seen in motion.
          </h1>
          <p className="type-lead mt-5">
            Fluid spring physics, hardware-accelerated glass, and zero-clutter
            surfaces on Windows.
          </p>
        </Container>

        <Container size="wide" className="mt-14">
          <div className="studio-bezel relative overflow-hidden rounded-[26px] p-2 sm:p-3">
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
          </div>
        </Container>
      </section>

      <Section surface="dark">
        <Container size="wide">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Before &amp; After
            </p>
            <h2 className="type-h2 mt-2">
              See what disappears from your desktop.
            </h2>
            <p className="type-lead mt-3">
              Drag the handle to compare a standard Windows desktop against
              Ripple&apos;s unified top surface.
            </p>
          </div>

          <div className="mt-12">
            <BeforeAfterSlider
              beforeSrc="/screenshots/before-windows.png"
              afterSrc="/screenshots/island-notch.png"
            />
          </div>
        </Container>
      </Section>

      <Section surface="dark">
        <Container size="wide">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              Gallery
            </p>
            <h2 className="type-h2 mt-2">Every surface, up close.</h2>
          </div>

          <div className="mt-12 grid gap-10 md:grid-cols-2">
            {VERIFIED_FEATURES.map((feat) => (
              <m.figure
                key={feat.id}
                variants={fadeUpVariant}
                initial="hidden"
                whileInView="visible"
                viewport={REVEAL_VIEWPORT}
                className="squircle-card overflow-hidden border border-white/10 bg-white/[0.03] p-4 sm:p-5"
              >
                <DesktopFrame
                  src={feat.mediaSrc}
                  alt={feat.mediaAlt}
                  placeholderNote={feat.placeholderNote}
                  aspect="wide"
                />
                <figcaption className="mt-4 px-1">
                  <p className="text-sm font-semibold text-white">
                    {feat.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {feat.description}
                  </p>
                </figcaption>
              </m.figure>
            ))}
          </div>
        </Container>
      </Section>
    </>
  );
}

import { useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';
import { DesktopFrame } from '@/components/showcase/DesktopFrame';

const STEPS = [
  {
    num: '01',
    title: 'Freeze & 60fps Spline Lasso',
    body: 'Press Alt + Shift + V to freeze the active monitor inside a pre-warmed transparent overlay. Circle or drag over anything on screen with a smooth Catmull-Rom spline.',
    img: '/screenshots/ripple-vision.png',
    note: 'Drop capture at public/screenshots/ripple-vision.png',
  },
  {
    num: '02',
    title: 'Instant Offline WinRT OCR & Swatches',
    body: 'Before a single network request leaves your PC, ripple_helper.exe quantizes the top 5 hex colors and runs Windows WinRT OCR to extract URLs, emails, and code.',
    img: '/screenshots/ripple-lookup.png',
    note: 'Drop capture at public/screenshots/ripple-lookup.png',
  },
  {
    num: '03',
    title: 'Embedded Google Lens & Gemini Handoff',
    body: 'The Island expands smoothly with a sandboxed WebContentsView for visual Google Lens matching or 1-click Explain, Solve, and Translate handoff to Gemini.',
    img: '/screenshots/clipboard-shelf.png',
    note: 'Drop capture at public/screenshots/clipboard-shelf.png',
  },
];

export function VisionPipeline() {
  const [active_idx, set_active_idx] = useState(0);
  const current = STEPS[active_idx];

  return (
    <Section surface="light">
      <Container size="wide">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            3-Layer Pipeline
          </p>
          <h2 className="type-h2 mt-2">
            From screen pixels to answers in milliseconds.
          </h2>
        </div>

        <div className="mt-14 grid gap-12 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-5">
            {STEPS.map((step, idx) => {
              const active = idx === active_idx;
              return (
                <m.button
                  key={step.num}
                  type="button"
                  onClick={() => set_active_idx(idx)}
                  onViewportEnter={() => set_active_idx(idx)}
                  viewport={{ amount: 0.7 }}
                  className={`w-full rounded-2xl border p-6 text-left transition-all duration-300 ${
                    active
                      ? 'border-[var(--text-primary)] bg-[var(--bg-secondary)]'
                      : 'border-[var(--border-subtle)] bg-transparent opacity-65 hover:opacity-100'
                  }`}
                >
                  <span className="font-mono text-xs text-[var(--accent-primary)]">
                    {step.num}
                  </span>
                  <h3 className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {step.body}
                  </p>
                </m.button>
              );
            })}
          </div>

          <div className="lg:sticky lg:top-24 lg:col-span-7">
            <AnimatePresence mode="wait">
              <m.div
                key={current.num}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              >
                <DesktopFrame
                  src={current.img}
                  alt={current.title}
                  placeholderNote={current.note}
                  aspect="wide"
                />
              </m.div>
            </AnimatePresence>
          </div>
        </div>
      </Container>
    </Section>
  );
}

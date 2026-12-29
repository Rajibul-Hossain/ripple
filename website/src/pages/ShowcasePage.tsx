import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';
import { DesktopFrame } from '@/components/showcase/DesktopFrame';

const DEMO_VIDEO =
  'https://github.com/user-attachments/assets/73a1e727-4945-4532-a2f4-72196db82f7a';

const GALLERY = [
  {
    title: 'Full Desktop Walkthrough',
    desc: 'Ripple operating live on Windows with smooth island expansion and tab switching.',
    videoSrc: DEMO_VIDEO,
    placeholderNote: 'Demo video loaded from GitHub release assets.',
  },
  {
    title: 'Clipboard & File Shelf',
    desc: 'Focused dark panel for recent clipboard items and temporary drag-and-drop files.',
    mediaSrc: '/screenshots/clipboard-shelf.png',
    placeholderNote: 'Add screenshot at public/screenshots/clipboard-shelf.png',
  },
  {
    title: 'Word Lookup & Vision Overlay',
    desc: 'Instant text lookup and lasso screen inspection without leaving your active app.',
    mediaSrc: '/screenshots/lookup-vision.png',
    placeholderNote: 'Add screenshot at public/screenshots/lookup-vision.png',
  },
];

export function ShowcasePage() {
  useDocumentMeta('Showcase — Ripple', 'See Ripple in action on Windows.');

  return (
    <Section surface="dark" className="pt-32 md:pt-40">
      <Container size="wide">
        <div className="max-w-2xl">
          <h1 className="type-display">In motion.</h1>
          <p className="type-lead mt-5">
            Real captures of Ripple running natively on Windows—no synthetic mockups.
          </p>
        </div>

        <div className="mt-16 space-y-20">
          {GALLERY.map((item) => (
            <div key={item.title} className="space-y-5">
              <DesktopFrame
                src={item.mediaSrc}
                videoSrc={item.videoSrc}
                alt={item.title}
                placeholderNote={item.placeholderNote}
              />
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <h2 className="text-lg font-semibold">{item.title}</h2>
                <p className="text-sm text-[var(--text-secondary)]">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </Section>
  );
}
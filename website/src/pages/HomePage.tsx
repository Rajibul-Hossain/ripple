import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { Hero } from '@/sections/Hero/Hero';
import { Introduction } from '@/sections/Introduction/Introduction';
import { Features } from '@/sections/Features/Features';
import { InteractiveShowcase } from '@/sections/InteractiveShowcase/InteractiveShowcase';
import { Philosophy } from '@/sections/Philosophy/Philosophy';
import { DownloadSection } from '@/sections/Download/DownloadSection';
import { OpenSource } from '@/sections/OpenSource/OpenSource';

export function HomePage() {
  useDocumentMeta(
    'Ripple — Your desktop. Reimagined.',
    'A more fluid, interactive way to experience your Windows desktop.'
  );

  return (
    <>
      <Hero />
      <Introduction />
      <Features />
      <InteractiveShowcase />
      <Philosophy />
      <DownloadSection />
      <OpenSource />
    </>
  );
}
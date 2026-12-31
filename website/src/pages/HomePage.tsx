import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { Hero } from '@/sections/Hero/Hero';
import { Introduction } from '@/sections/Introduction/Introduction';
import { VisionPlayground } from '@/sections/VisionPlayground/VisionPlayground';
import { VisionPipeline } from '@/sections/VisionPipeline/VisionPipeline';
import { Features } from '@/sections/Features/Features';
import { InteractiveShowcase } from '@/sections/InteractiveShowcase/InteractiveShowcase';
import { ArchitectureSection } from '@/sections/Architecture/ArchitectureSection';
import { Philosophy } from '@/sections/Philosophy/Philosophy';
import { DownloadSection } from '@/sections/Download/DownloadSection';
import { OpenSource } from '@/sections/OpenSource/OpenSource';

export function HomePage() {
  useDocumentMeta(
    'Ripple — Your desktop. Reimagined.',
    'A native-feeling Dynamic Island & top-bezel notch overlay for Windows 10 & 11.',
  );

  return (
    <>
      <Hero />
      <Introduction />
      <VisionPlayground />
      <VisionPipeline />
      <Features />
      <InteractiveShowcase />
      <ArchitectureSection />
      <Philosophy />
      <DownloadSection />
      <OpenSource />
    </>
  );
}

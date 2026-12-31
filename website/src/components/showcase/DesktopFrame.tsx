import { useState } from 'react';

interface DesktopFrameProps {
  src?: string;
  videoSrc?: string;
  alt: string;
  placeholderNote: string;
  aspect?: 'video' | 'wide';
}

export function DesktopFrame({
  src,
  videoSrc,
  alt,
  placeholderNote,
  aspect = 'video',
}: DesktopFrameProps) {
  const [img_err, set_img_err] = useState(false);
  const ratio = aspect === 'wide' ? 'aspect-[16/10]' : 'aspect-video';

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[20px] border border-[var(--border-subtle)] bg-[var(--bg-secondary)] ${ratio}`}
      style={{ boxShadow: 'var(--frame-shadow)' }}
    >
      {videoSrc ? (
        <video
          src={videoSrc}
          autoPlay
          loop
          muted
          playsInline
          className="h-full w-full object-cover"
        />
      ) : src && !img_err ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => set_img_err(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center">
          <span className="text-xs font-mono uppercase tracking-wider text-[var(--text-secondary)]">
            Asset Pending
          </span>
          <p className="max-w-md text-sm text-[var(--text-secondary)]">
            {placeholderNote}
          </p>
        </div>
      )}
    </div>
  );
}

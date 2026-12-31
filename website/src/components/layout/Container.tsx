import type { ReactNode } from 'react';

interface ContainerProps {
  children: ReactNode;
  size?: 'narrow' | 'default' | 'wide';
  className?: string;
}

const WIDTHS = {
  narrow: 'max-w-[740px]',
  default: 'max-w-[1080px]',
  wide: 'max-w-[1280px]',
};

export function Container({
  children,
  size = 'wide',
  className = '',
}: ContainerProps) {
  return (
    <div
      className={`mx-auto w-full px-5 sm:px-8 lg:px-12 ${WIDTHS[size]} ${className}`}
    >
      {children}
    </div>
  );
}

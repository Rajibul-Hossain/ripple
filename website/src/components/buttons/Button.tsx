import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
} from 'react';
import { Link } from 'react-router-dom';

type Variant = 'primary' | 'secondary' | 'ghost';

interface BaseProps {
  variant?: Variant;
  size?: 'sm' | 'md';
  children: ReactNode;
  className?: string;
}

type ButtonAsButton = BaseProps &
  ButtonHTMLAttributes<HTMLButtonElement> & { to?: never; href?: never };
type ButtonAsLink = BaseProps & { to: string; href?: never };
type ButtonAsAnchor = BaseProps &
  AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; to?: never };

type ButtonProps = ButtonAsButton | ButtonAsLink | ButtonAsAnchor;

const STYLES: Record<Variant, string> = {
  primary:
    'bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-hover)] border border-transparent',
  secondary:
    'bg-transparent text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-[var(--text-secondary)]',
  ghost:
    'bg-transparent text-[var(--accent-primary)] hover:underline underline-offset-4 border border-transparent px-0',
};

const SIZES = {
  sm: 'h-9 px-4 text-sm',
  md: 'h-11 px-6 text-[15px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const cls = `inline-flex items-center justify-center gap-2 rounded-full font-medium transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] ${STYLES[variant]} ${variant === 'ghost' ? '' : SIZES[size]} ${className}`;

  if ('to' in rest && rest.to) {
    return (
      <Link to={rest.to} className={cls}>
        {children}
      </Link>
    );
  }

  if ('href' in rest && rest.href) {
    return (
      <a className={cls} {...rest}>
        {children}
      </a>
    );
  }

  return (
    <button
      className={cls}
      {...(rest as ButtonHTMLAttributes<HTMLButtonElement>)}
    >
      {children}
    </button>
  );
}

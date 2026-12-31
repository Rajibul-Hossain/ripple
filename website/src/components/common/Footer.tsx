import { Link } from 'react-router-dom';
import { BRAND } from '@/config/brand';
import { FOOTER_NAV } from '@/config/navigation';
import { Container } from '@/components/layout/Container';

export function Footer() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-primary)] py-12 text-[13px] text-[var(--text-secondary)]">
      <Container className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="font-semibold text-[var(--text-primary)]">
            {BRAND.name}
          </span>
          <span>·</span>
          <span>
            © {BRAND.copyrightYear}{' '}
            <a
              href={`https://github.com/${BRAND.repoOwner}`}
              target="_blank"
              rel="noreferrer"
              className="hover:text-[var(--text-primary)] transition-colors"
            >
              Rajibul
            </a>
          </span>
        </div>

        <nav
          className="flex flex-wrap items-center gap-x-6 gap-y-2"
          aria-label="Footer"
        >
          {FOOTER_NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="hover:text-[var(--text-primary)] transition-colors"
            >
              {item.label}
            </Link>
          ))}
          <a
            href={BRAND.githubUrl}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[var(--text-primary)] transition-colors"
          >
            GitHub
          </a>
        </nav>
      </Container>
    </footer>
  );
}

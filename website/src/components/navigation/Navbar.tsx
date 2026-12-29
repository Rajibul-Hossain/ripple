import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { PRIMARY_NAV } from '@/config/navigation';
import { Button } from '@/components/buttons/Button';

const DARK_ROUTES = new Set(['/showcase']);

export function Navbar() {
  const [is_open, set_open] = useState(false);
  const [scrolled, set_scrolled] = useState(false);
  const loc = useLocation();
  const is_dark = DARK_ROUTES.has(loc.pathname);

  useEffect(() => {
    set_open(false);
  }, [loc.pathname]);

  useEffect(() => {
    const on_scroll = () => set_scrolled(window.scrollY > 12);
    window.addEventListener('scroll', on_scroll, { passive: true });
    return () => window.removeEventListener('scroll', on_scroll);
  }, []);

  return (
    <header
      data-surface={is_dark ? 'dark' : undefined}
      className={`fixed inset-x-0 top-0 z-50 h-14 transition-colors duration-200 backdrop-blur-xl ${
        scrolled
          ? 'bg-[var(--nav-bg)] border-b border-[var(--border-subtle)]/70'
          : 'bg-transparent border-b border-transparent'
      }`}
    >
      <div className="mx-auto flex h-full max-w-[1280px] items-center justify-between px-5 sm:px-8 lg:px-12">
        <Link
          to="/"
          className="flex items-center gap-2.5 font-semibold tracking-tight text-[var(--text-primary)]"
        >
          <svg width="20" height="20" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <rect width="64" height="64" rx="16" fill="#0B0B0D" />
            <circle cx="32" cy="32" r="20" stroke="#2997FF" strokeWidth="3.5" strokeOpacity="0.35" />
            <circle cx="32" cy="32" r="12" stroke="#2997FF" strokeWidth="4" strokeOpacity="0.75" />
            <circle cx="32" cy="32" r="5" fill="#2997FF" />
          </svg>
          <span>{BRAND.name}</span>
        </Link>

        <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
          {PRIMARY_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-5">
          <a
            href={BRAND.githubUrl}
            target="_blank"
            rel="noreferrer"
            className="text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            GitHub
          </a>
          <Button to="/download" size="sm">
            Download
          </Button>
        </div>

        <button
          type="button"
          className="md:hidden p-2 text-[var(--text-primary)]"
          aria-label={is_open ? 'Close menu' : 'Open menu'}
          aria-expanded={is_open}
          onClick={() => set_open((v) => !v)}
        >
          {is_open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      {is_open && (
        <div className="md:hidden border-b border-[var(--border-subtle)] bg-[var(--bg-primary)] px-6 py-5">
          <nav className="flex flex-col gap-4" aria-label="Mobile">
            {PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className="text-base font-medium text-[var(--text-primary)]"
              >
                {item.label}
              </NavLink>
            ))}
            <a
              href={BRAND.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="text-base font-medium text-[var(--text-secondary)]"
            >
              GitHub
            </a>
            <div className="pt-2">
              <Button to="/download" className="w-full">
                Download Ripple
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
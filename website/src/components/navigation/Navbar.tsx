import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { m } from 'motion/react';
import { Menu, Search, X } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { PRIMARY_NAV } from '@/config/navigation';
import { Button } from '@/components/buttons/Button';

const DARK_ROUTES = new Set(['/showcase']);
const NAV_SPRING = { type: 'spring' as const, stiffness: 380, damping: 32 };

export function Navbar() {
  const [is_open, set_open] = useState(false);
  const [scrolled, set_scrolled] = useState(false);
  const loc = useLocation();
  const is_dark = DARK_ROUTES.has(loc.pathname);

  useEffect(() => {
    set_open(false);
  }, [loc.pathname]);

  useEffect(() => {
    const on_scroll = () => set_scrolled(window.scrollY > 16);
    on_scroll();
    window.addEventListener('scroll', on_scroll, { passive: true });
    return () => window.removeEventListener('scroll', on_scroll);
  }, []);

  const open_palette = () => {
    window.dispatchEvent(new CustomEvent('open-command-palette'));
  };

  return (
    <header
      data-surface={is_dark ? 'dark' : undefined}
      className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 transition-all duration-300 pointer-events-none"
    >
      <div
        className={`pointer-events-auto mx-auto flex h-14 max-w-[1240px] items-center justify-between rounded-2xl px-4 sm:px-6 transition-all duration-300 ${
          scrolled
            ? is_dark
              ? 'bg-[#0b0b0d]/80 backdrop-blur-2xl border border-white/12 shadow-[0_12px_40px_-12px_rgba(0,0,0,0.75)]'
              : 'bg-white/80 backdrop-blur-2xl border border-black/8 shadow-[0_12px_36px_-14px_rgba(0,0,0,0.12)]'
            : 'bg-transparent border border-transparent'
        }`}
      >
        <Link
          to="/"
          className="flex items-center gap-2.5 font-semibold tracking-tight text-[var(--text-primary)]"
        >
          <img
            src="/favicon.svg"
            alt={BRAND.name}
            className="h-6 w-6 rounded-md object-contain"
          />
          <span>{BRAND.name}</span>
        </Link>

        <nav
          className={`hidden md:flex items-center gap-1 rounded-full p-1 ${
            is_dark
              ? 'bg-white/[0.05] border border-white/8'
              : 'bg-black/[0.04] border border-black/[0.05]'
          }`}
          aria-label="Primary"
        >
          {PRIMARY_NAV.map((item) => {
            const active =
              item.to === '/'
                ? loc.pathname === '/'
                : loc.pathname.startsWith(item.to);

            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={`relative rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                  active
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <m.span
                    layoutId="nav-active-pill"
                    transition={NAV_SPRING}
                    className={`absolute inset-0 rounded-full ${
                      is_dark
                        ? 'bg-white/12 shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]'
                        : 'bg-white shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                    }`}
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <button
            type="button"
            onClick={open_palette}
            aria-label="Open command palette"
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs transition-colors ${
              is_dark
                ? 'border border-white/12 bg-white/[0.05] text-white/70 hover:bg-white/10 hover:text-white'
                : 'border border-black/10 bg-black/[0.03] text-[#6e6e73] hover:bg-black/[0.07] hover:text-[#1d1d1f]'
            }`}
          >
            <Search size={13} />
            <span className="font-mono text-[11px]">Ctrl K</span>
          </button>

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
        <div
          className={`pointer-events-auto mx-auto mt-2 max-w-[1240px] rounded-2xl border p-5 backdrop-blur-2xl md:hidden ${
            is_dark
              ? 'border-white/12 bg-[#0b0b0d]/95 text-white'
              : 'border-black/10 bg-white/95 text-[#1d1d1f] shadow-xl'
          }`}
        >
          <nav className="flex flex-col gap-3" aria-label="Mobile">
            {PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className="rounded-lg px-2 py-1.5 text-base font-medium text-[var(--text-primary)]"
              >
                {item.label}
              </NavLink>
            ))}
            <a
              href={BRAND.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-lg px-2 py-1.5 text-base font-medium text-[var(--text-secondary)]"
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

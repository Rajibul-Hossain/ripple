import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  Search,
  Sparkles,
} from 'lucide-react';
import { BRAND } from '@/config/brand';
import { DOC_ARTICLES } from '@/config/docs';

interface CmdItem {
  id: string;
  label: string;
  group: string;
  action: () => void;
  icon: 'nav' | 'doc' | 'dl' | 'gh' | 'copy';
}

export function CommandPalette() {
  const [open, set_open] = useState(false);
  const [query, set_query] = useState('');
  const [copied, set_copied] = useState(false);
  const nav = useNavigate();
  useEffect(() => {
    const on_key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        set_open((v) => !v);
      } else if (e.key === 'Escape') {
        set_open(false);
      }
    };
    const on_custom_open = () => set_open(true);

    window.addEventListener('keydown', on_key);
    window.addEventListener('open-command-palette', on_custom_open);
    return () => {
      window.removeEventListener('keydown', on_key);
      window.removeEventListener('open-command-palette', on_custom_open);
    };
  }, []);
  const go = (path: string) => {
    set_open(false);
    set_query('');
    nav(path);
  };

  const items: CmdItem[] = [
    {
      id: 'home',
      label: 'Home',
      group: 'Pages',
      action: () => go('/'),
      icon: 'nav',
    },
    {
      id: 'features',
      label: 'Features & 10-Tab Carousel',
      group: 'Pages',
      action: () => go('/features'),
      icon: 'nav',
    },
    {
      id: 'showcase',
      label: 'Showcase',
      group: 'Pages',
      action: () => go('/showcase'),
      icon: 'nav',
    },
    {
      id: 'download',
      label: 'Download Ripple v1.5.0',
      group: 'Pages',
      action: () => go('/download'),
      icon: 'dl',
    },
    {
      id: 'changelog',
      label: 'Changelog',
      group: 'Pages',
      action: () => go('/changelog'),
      icon: 'nav',
    },
    ...DOC_ARTICLES.map((doc) => ({
      id: `doc-${doc.slug}`,
      label: `Docs · ${doc.title}`,
      group: 'Documentation',
      action: () => go(`/docs/${doc.slug}`),
      icon: 'doc' as const,
    })),
    {
      id: 'clone',
      label: copied ? 'Copied git clone command' : 'Copy git clone command',
      group: 'Actions',
      action: () => {
        navigator.clipboard
          ?.writeText(`git clone ${BRAND.githubUrl}.git`)
          .catch(() => {});
        set_copied(true);
        setTimeout(() => set_copied(false), 1400);
      },
      icon: 'copy',
    },
    {
      id: 'github',
      label: 'Open GitHub Repository',
      group: 'Actions',
      action: () => {
        set_open(false);
        window.open(BRAND.githubUrl, '_blank', 'noreferrer');
      },
      icon: 'gh',
    },
  ];

  const q = query.trim().toLowerCase();
  const filtered = q
    ? items.filter((i) => i.label.toLowerCase().includes(q))
    : items;

  const render_icon = (type: CmdItem['icon']) => {
    if (type === 'dl') return <Download size={15} />;
    if (type === 'doc') return <BookOpen size={15} />;
    if (type === 'gh') return <ExternalLink size={15} />;
    if (type === 'copy')
      return copied ? (
        <Check size={15} className="text-emerald-600" />
      ) : (
        <Copy size={15} />
      );
    return <Sparkles size={15} />;
  };

  return (
    <AnimatePresence>
      {open && (
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => set_open(false)}
          className="glass-backdrop fixed inset-0 z-50 flex items-start justify-center px-4 pt-[14vh]"
        >
          <m.div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel w-full max-w-lg overflow-hidden rounded-2xl text-[#1d1d1f]"
          >
            <div className="flex items-center gap-3 border-b border-black/10 px-4 py-3.5">
              <Search size={16} className="text-[#6e6e73]" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => set_query(e.target.value)}
                placeholder="Jump to page, docs, or action…"
                className="w-full bg-transparent text-sm outline-none placeholder:text-[#6e6e73]"
              />
              <kbd className="kbd-key">Esc</kbd>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#6e6e73]">
                  No matching commands.
                </p>
              ) : (
                filtered.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-black/6"
                  >
                    <span className="flex items-center gap-3">
                      <span className="text-[#6e6e73]">
                        {render_icon(item.icon)}
                      </span>
                      <span>{item.label}</span>
                    </span>
                    <ArrowRight size={14} className="text-[#6e6e73]" />
                  </button>
                ))
              )}
            </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}

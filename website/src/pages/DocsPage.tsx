import { useState } from 'react';
import { DOC_ARTICLES } from '@/config/docs';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';

const GROUPS = ['Getting Started', 'Guides', 'Development'] as const;

export function DocsPage() {
  useDocumentMeta('Documentation — Ripple', 'Guides and development documentation for Ripple.');
  const [slug, set_slug] = useState(DOC_ARTICLES[0].slug);
  const active = DOC_ARTICLES.find((a) => a.slug === slug) ?? DOC_ARTICLES[0];

  return (
    <Section surface="light" className="pt-28 md:pt-36">
      <Container size="wide">
        <div className="grid gap-12 lg:grid-cols-12">
          <aside className="lg:col-span-3">
            <nav className="sticky top-24 space-y-6" aria-label="Documentation">
              {GROUPS.map((grp) => (
                <div key={grp}>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    {grp}
                  </p>
                  <ul className="mt-2.5 space-y-1">
                    {DOC_ARTICLES.filter((a) => a.group === grp).map((art) => (
                      <li key={art.slug}>
                        <button
                          type="button"
                          onClick={() => set_slug(art.slug)}
                          className={`w-full rounded-lg px-3 py-1.5 text-left text-sm transition-colors ${
                            art.slug === active.slug
                              ? 'bg-[var(--bg-secondary)] font-medium text-[var(--text-primary)]'
                              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {art.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>

          <article className="lg:col-span-9 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
              {active.group}
            </p>
            <h1 className="type-h2 mt-2">{active.title}</h1>
            <p className="type-lead mt-3">{active.summary}</p>

            <div className="mt-10 space-y-8 border-t border-[var(--border-subtle)] pt-8">
              {active.blocks.map((blk) => (
                <section key={blk.heading}>
                  <h2 className="text-lg font-semibold">{blk.heading}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {blk.body}
                  </p>
                  {blk.code && (
                    <pre className="mt-4 overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-4 font-mono text-xs text-[var(--text-primary)]">
                      <code>{blk.code}</code>
                    </pre>
                  )}
                </section>
              ))}
            </div>
          </article>
        </div>
      </Container>
    </Section>
  );
}
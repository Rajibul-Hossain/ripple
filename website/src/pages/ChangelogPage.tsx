import { ExternalLink } from 'lucide-react';
import { useReleases } from '@/hooks/useReleases';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { BRAND } from '@/config/brand';
import { MarkdownBody } from '@/utils/markdown';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';

export function ChangelogPage() {
  useDocumentMeta(
    'Changelog — Ripple',
    'Version history and release notes for Ripple.',
  );
  const { releases, loading, error } = useReleases();

  return (
    <Section surface="light" className="pt-32 md:pt-40">
      <Container size="narrow">
        <h1 className="type-display">Changelog.</h1>
        <p className="type-lead mt-4">
          Every release synced directly from GitHub Releases.
        </p>

        <div className="mt-14 space-y-12">
          {loading && (
            <p className="text-sm text-[var(--text-secondary)]">
              Loading releases…
            </p>
          )}

          {(error || (!loading && releases.length === 0)) && (
            <div className="rounded-2xl border border-[var(--border-subtle)] p-6 text-sm text-[var(--text-secondary)]">
              Unable to load releases directly right now.{' '}
              <a
                href={BRAND.releasesUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[var(--accent-primary)] underline underline-offset-4"
              >
                View full release history on GitHub
              </a>
              .
            </div>
          )}

          {releases.map((rel) => (
            <article
              key={rel.id}
              className="border-t border-[var(--border-subtle)] pt-8"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-xl font-semibold">
                  {rel.name || rel.tag_name}
                </h2>
                <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
                  <time>
                    {new Date(rel.published_at).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </time>
                  <a
                    href={rel.html_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                  >
                    GitHub <ExternalLink size={12} />
                  </a>
                </div>
              </div>
              <div className="mt-4">
                <MarkdownBody
                  source={rel.body || 'No release notes provided.'}
                />
              </div>
            </article>
          ))}
        </div>
      </Container>
    </Section>
  );
}

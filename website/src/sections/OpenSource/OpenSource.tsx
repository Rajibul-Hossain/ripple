import { ArrowUpRight } from 'lucide-react';
import { BRAND } from '@/config/brand';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';

export function OpenSource() {
  return (
    <Section surface="light" compact>
      <Container size="default">
        <div className="grid gap-8 border-t border-[var(--border-subtle)] pt-12 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <h2 className="type-h3">Built in the open.</h2>
            <p className="mt-3 max-w-xl text-base text-[var(--text-secondary)]">
              Ripple is developed publicly on GitHub. Inspect the Electron app
              and native C# helper, report issues, or follow upcoming releases
              directly from the repository.
            </p>
            <p className="mt-3 text-xs text-[var(--text-secondary)]">
              {BRAND.licenseLabel}
            </p>
          </div>

          <div className="flex flex-wrap gap-6 md:col-span-5 md:justify-end text-sm font-medium">
            <a
              href={BRAND.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
            >
              Repository <ArrowUpRight size={15} />
            </a>
            <a
              href={BRAND.issuesUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[var(--text-primary)] hover:text-[var(--accent-primary)]"
            >
              Issue Tracker <ArrowUpRight size={15} />
            </a>
          </div>
        </div>
      </Container>
    </Section>
  );
}

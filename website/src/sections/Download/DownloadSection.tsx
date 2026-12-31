import { Download, ExternalLink } from 'lucide-react';
import { useLatestRelease } from '@/hooks/useLatestRelease';
import { RELEASE_FALLBACK } from '@/config/release';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';
import { Button } from '@/components/buttons/Button';

export function DownloadSection() {
  const { release, loading } = useLatestRelease();
  const exe_asset = release?.assets.find((a) => a.name.endsWith('.exe'));
  const dl_url =
    exe_asset?.browser_download_url ??
    release?.html_url ??
    RELEASE_FALLBACK.downloadUrl;
  const ver = release?.tag_name ?? RELEASE_FALLBACK.version;

  return (
    <Section surface="secondary">
      <Container size="narrow" className="text-center">
        <span className="inline-block rounded-full border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3.5 py-1 font-mono text-xs text-[var(--text-secondary)]">
          {loading ? 'Checking latest release…' : ver}
        </span>

        <h2 className="type-h2 mt-5">Ready for your desktop.</h2>
        <p className="mt-4 text-base text-[var(--text-secondary)]">
          {RELEASE_FALLBACK.requirements}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Button href={dl_url} target="_blank" rel="noreferrer">
            <Download size={16} />
            Download Ripple
          </Button>
          <Button variant="secondary" to="/download">
            All download details
          </Button>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-6 text-sm text-[var(--text-secondary)]">
          <a
            href={release?.html_url ?? RELEASE_FALLBACK.releaseNotesUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
          >
            GitHub Releases <ExternalLink size={13} />
          </a>
          <Button variant="ghost" to="/docs">
            Installation guide
          </Button>
          <Button variant="ghost" to="/changelog">
            Release notes
          </Button>
        </div>
      </Container>
    </Section>
  );
}

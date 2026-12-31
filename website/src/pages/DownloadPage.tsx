import { Download, ExternalLink, FileCode2 } from 'lucide-react';
import { useLatestRelease } from '@/hooks/useLatestRelease';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { BRAND } from '@/config/brand';
import { RELEASE_FALLBACK } from '@/config/release';
import { Section } from '@/components/layout/Section';
import { Container } from '@/components/layout/Container';
import { Button } from '@/components/buttons/Button';

function format_bytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DownloadPage() {
  useDocumentMeta(
    'Download — Ripple',
    'Download the latest Windows release of Ripple.',
  );
  const { release, loading } = useLatestRelease();

  const exe_asset = release?.assets.find((a) => a.name.endsWith('.exe'));
  const primary_url =
    exe_asset?.browser_download_url ??
    release?.html_url ??
    RELEASE_FALLBACK.downloadUrl;
  const ver = release?.tag_name ?? RELEASE_FALLBACK.version;
  const pub_date = release?.published_at
    ? new Date(release.published_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null;

  return (
    <Section surface="light" className="pt-32 md:pt-40">
      <Container size="default">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-wider text-[var(--accent-primary)]">
            {loading ? 'Fetching latest release…' : ver}
          </p>
          <h1 className="type-display mt-3">Download Ripple.</h1>
          <p className="type-lead mt-4">{RELEASE_FALLBACK.requirements}</p>
          {pub_date && (
            <p className="mt-2 text-xs text-[var(--text-secondary)]">
              Released {pub_date}
            </p>
          )}

          <div className="mt-8 flex flex-wrap gap-4">
            <Button href={primary_url} target="_blank" rel="noreferrer">
              <Download size={16} />
              {exe_asset
                ? `Download ${exe_asset.name}`
                : 'Download from GitHub Releases'}
            </Button>
            <Button
              variant="secondary"
              href={BRAND.releasesUrl}
              target="_blank"
              rel="noreferrer"
            >
              All Releases <ExternalLink size={14} />
            </Button>
          </div>
        </div>

        {release && release.assets.length > 0 && (
          <div className="mt-16 border-t border-[var(--border-subtle)] pt-10">
            <h2 className="text-lg font-semibold">Release packages</h2>
            <div className="mt-5 divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)]">
              {release.assets.map((asset) => (
                <a
                  key={asset.id}
                  href={asset.browser_download_url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between px-5 py-4 transition-colors hover:bg-[var(--bg-secondary)]"
                >
                  <span className="flex items-center gap-3 font-mono text-sm">
                    <FileCode2
                      size={16}
                      className="text-[var(--text-secondary)]"
                    />
                    {asset.name}
                  </span>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {format_bytes(asset.size)}
                  </span>
                </a>
              ))}
            </div>
          </div>
        )}
      </Container>
    </Section>
  );
}

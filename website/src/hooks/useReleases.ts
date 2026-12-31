import { useEffect, useState } from 'react';
import { BRAND } from '@/config/brand';
import type { GitHubRelease } from '@/types/github';

const CACHE_KEY = 'ripple_releases_list_v1';

interface ReleasesState {
  releases: GitHubRelease[];
  loading: boolean;
  error: boolean;
}

export function useReleases(): ReleasesState {
  const [state, set_state] = useState<ReleasesState>({
    releases: [],
    loading: true,
    error: false,
  });

  useEffect(() => {
    const cached = sessionStorage.getItem(CACHE_KEY);
    if (cached) {
      try {
        set_state({
          releases: JSON.parse(cached),
          loading: false,
          error: false,
        });
        return;
      } catch {
        sessionStorage.removeItem(CACHE_KEY);
      }
    }

    const ctrl = new AbortController();
    const url = `https://api.github.com/repos/${BRAND.repoOwner}/${BRAND.repoName}/releases`;

    fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((res) => {
        if (!res.ok) throw new Error('releases_fetch_failed');
        return res.json() as Promise<GitHubRelease[]>;
      })
      .then((data) => {
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
        set_state({ releases: data, loading: false, error: false });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          set_state({ releases: [], loading: false, error: true });
        }
      });

    return () => ctrl.abort();
  }, []);

  return state;
}

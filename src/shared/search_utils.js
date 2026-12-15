const http_scheme_re = /^https?:\/\//i;
const domain_like_re =
  /^(localhost(:\d{1,5})?([/?#].*)?|([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,24}(:\d{1,5})?([/?#].*)?)$/;

export function build_google_search_url(query) {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

export function resolve_search_target(raw) {
  if (typeof raw !== 'string') return null;
  const query = raw.trim();
  if (!query) return null;

  if (!/\s/.test(query)) {
    if (http_scheme_re.test(query)) {
      try {
        const parsed = new URL(query);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          return {
            kind: 'url',
            url: parsed.href,
            label: parsed.hostname || query,
          };
        }
      } catch {
        // Fall through to Google search
      }
      return {
        kind: 'search',
        url: build_google_search_url(query),
        label: query.slice(0, 40),
      };
    }

    if (domain_like_re.test(query)) {
      const prefix = query.toLowerCase().startsWith('localhost')
        ? 'http://'
        : 'https://';
      try {
        const parsed = new URL(`${prefix}${query}`);
        return {
          kind: 'url',
          url: parsed.href,
          label: parsed.hostname,
        };
      } catch {
        // Fall through to Google search
      }
    }
  }

  return {
    kind: 'search',
    url: build_google_search_url(query),
    label: query.slice(0, 40),
  };
}

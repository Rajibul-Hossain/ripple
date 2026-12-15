import { is_allowed_launcher_uri } from '../../shared/validators.js';
import { resolve_search_target } from '../../shared/search_utils.js';

export function create_launcher_svc({ open_external_fn } = {}) {
  async function open_uri(raw_uri) {
    if (typeof open_external_fn !== 'function') {
      return { ok: false, uri: '', error: 'Shell launcher unavailable' };
    }

    const uri = typeof raw_uri === 'string' ? raw_uri.trim() : '';
    if (!is_allowed_launcher_uri(uri)) {
      return { ok: false, uri: '', error: 'Blocked or invalid launcher URI' };
    }

    try {
      await open_external_fn(uri);
      return { ok: true, uri, error: '' };
    } catch (err) {
      return {
        ok: false,
        uri: '',
        error: err?.message || 'Failed to launch target',
      };
    }
  }

  async function open_search(raw_query) {
    if (typeof open_external_fn !== 'function') {
      return {
        ok: false,
        kind: '',
        url: '',
        label: '',
        error: 'Shell launcher unavailable',
      };
    }

    const target = resolve_search_target(raw_query);
    if (!target) {
      return {
        ok: false,
        kind: '',
        url: '',
        label: '',
        error: 'Enter a search query or URL',
      };
    }

    try {
      await open_external_fn(target.url);
      return { ok: true, ...target, error: '' };
    } catch (err) {
      return {
        ok: false,
        kind: target.kind,
        url: target.url,
        label: target.label,
        error: err?.message || 'Failed to open browser',
      };
    }
  }

  return {
    open_uri,
    open_search,
  };
}

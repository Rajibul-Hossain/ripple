import { describe, expect, it } from 'vitest';
import {
  build_google_search_url,
  resolve_search_target,
} from '../../src/shared/search_utils.js';

describe('resolve_search_target', () => {
  it('returns null for blank or non-string inputs', () => {
    expect(resolve_search_target('')).toBeNull();
    expect(resolve_search_target('   ')).toBeNull();
    expect(resolve_search_target(null)).toBeNull();
  });

  it('opens explicit http/https URLs directly', () => {
    expect(resolve_search_target('https://github.com/trending')).toEqual({
      kind: 'url',
      url: 'https://github.com/trending',
      label: 'github.com',
    });
  });

  it('adds https:// to bare domains and http:// to localhost', () => {
    expect(
      resolve_search_target('youtube.com/results?search_query=lofi'),
    ).toEqual({
      kind: 'url',
      url: 'https://youtube.com/results?search_query=lofi',
      label: 'youtube.com',
    });

    expect(resolve_search_target('localhost:5173/dashboard')).toEqual({
      kind: 'url',
      url: 'http://localhost:5173/dashboard',
      label: 'localhost',
    });
  });

  it('routes plain text queries and unsafe schemes safely to Google search', () => {
    expect(resolve_search_target('electron forge vite setup')).toEqual({
      kind: 'search',
      url: build_google_search_url('electron forge vite setup'),
      label: 'electron forge vite setup',
    });

    const js_attempt = resolve_search_target('javascript:alert(1)');
    expect(js_attempt.kind).toBe('search');
    expect(js_attempt.url.startsWith('https://www.google.com/search?q=')).toBe(
      true,
    );

    const file_attempt = resolve_search_target('file:///C:/Windows/win.ini');
    expect(file_attempt.kind).toBe('search');
    expect(
      file_attempt.url.startsWith('https://www.google.com/search?q='),
    ).toBe(true);
  });
});

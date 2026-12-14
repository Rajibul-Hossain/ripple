import { describe, expect, it } from 'vitest';
import {
  apply_theme_to_root,
  build_theme_overrides,
  resolve_theme_name,
} from '../../src/renderer/utils/theme_utils.js';

function create_fake_root() {
  const attrs = {};
  const props = {};
  return {
    attrs,
    props,
    setAttribute: (k, v) => {
      attrs[k] = v;
    },
    style: {
      setProperty: (k, v) => {
        props[k] = v;
      },
      removeProperty: (k) => {
        delete props[k];
      },
    },
  };
}

describe('resolve_theme_name', () => {
  it('falls back to default for unsupported themes', () => {
    expect(resolve_theme_name('win95')).toBe('win95');
    expect(resolve_theme_name('sleek_black')).toBe('sleek_black');
    expect(resolve_theme_name('unknown')).toBe('default');
  });
});

describe('build_theme_overrides', () => {
  it('maps custom named colors and adapts muted/button contrast', () => {
    const vars = build_theme_overrides({
      island_color: 'yellow',
      text_color: 'black',
    });

    expect(vars['--island-bg']).toBe('yellow');
    expect(vars['--island-text']).toBe('black');
    expect(vars['--island-muted']).toBe(
      'color-mix(in srgb, black 58%, transparent)',
    );
    expect(vars['--island-btn-bg']).toBe('black');
    expect(vars['--island-btn-text']).toBe('yellow');
  });

  it('allows safe https background images and drops unsafe inputs', () => {
    const ok = build_theme_overrides({
      bg_image_url: 'https://images.example.com/wall.png',
    });
    expect(ok['--island-bg-image']).toContain(
      'url("https://images.example.com/wall.png")',
    );

    const bad = build_theme_overrides({
      island_color: 'red; position: fixed',
      bg_image_url: 'javascript:alert(1)',
    });
    expect(bad).toEqual({});
  });
});

describe('apply_theme_to_root', () => {
  it('applies theme attribute and clears stale custom overrides when emptied', () => {
    const root = create_fake_root();

    apply_theme_to_root(
      { theme: 'default', island_color: 'yellow', text_color: 'black' },
      root,
    );
    expect(root.attrs['data-theme']).toBe('default');
    expect(root.props['--island-bg']).toBe('yellow');
    expect(root.props['--island-text']).toBe('black');

    apply_theme_to_root(
      { theme: 'win95', island_color: '', text_color: '' },
      root,
    );
    expect(root.attrs['data-theme']).toBe('win95');
    expect(root.props['--island-bg']).toBeUndefined();
    expect(root.props['--island-text']).toBeUndefined();
  });
});

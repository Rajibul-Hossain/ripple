import { describe, expect, it, vi } from 'vitest';
import {
  create_lookup_data_svc,
  eval_safe_math,
  normalize_lookup_term,
} from '../../src/main/services/lookup_data_svc.js';

describe('lookup_data_svc', () => {
  it('normalizes selected terms and evaluates offline math and colors', async () => {
    expect(normalize_lookup_term('  "Serendipity,"  ')).toBe('Serendipity');
    expect(eval_safe_math('(24 + 6) * 3')).toBe('90');
    expect(eval_safe_math('10 / 0')).toBeNull();

    const svc = create_lookup_data_svc({ fetch_fn: vi.fn() });
    const color = await svc.resolve('#38bdf8');
    expect(color.kind).toBe('color');
    expect(color.phonetic).toBe('rgb(56, 189, 248)');

    const calc = await svc.resolve('15 * 4 + 2');
    expect(calc.kind).toBe('math');
    expect(calc.phonetic).toBe('= 62');
  });

  it('combines dictionary and wikipedia context and caches results', async () => {
    const fetch_fn = vi.fn(async (url) => {
      if (url.includes('dictionaryapi.dev')) {
        return {
          ok: true,
          json: async () => [
            {
              word: 'ripple',
              phonetic: '/ˈɹɪp.əl/',
              meanings: [
                {
                  partOfSpeech: 'noun',
                  synonyms: ['wave', 'wavelet'],
                  definitions: [
                    {
                      definition: 'A small wave on the surface of water.',
                      example: 'A gentle ripple crossed the pond.',
                    },
                  ],
                },
              ],
            },
          ],
        };
      }
      return {
        ok: true,
        json: async () => ({
          title: 'Capillary wave',
          extract:
            'A capillary wave is a wave traveling along a phase boundary.',
          content_urls: {
            desktop: { page: 'https://en.wikipedia.org/wiki/Capillary_wave' },
          },
        }),
      };
    });

    const svc = create_lookup_data_svc({ fetch_fn });
    const first = await svc.resolve('ripple');
    expect(first.kind).toBe('word');
    expect(first.synonyms).toContain('wave');
    expect(first.examples[0]).toContain('pond');
    expect(first.context_title).toBe('Capillary wave');

    const second = await svc.resolve('RIPPLE');
    expect(second).toBe(first);
    expect(fetch_fn).toHaveBeenCalledTimes(2);
  });
});

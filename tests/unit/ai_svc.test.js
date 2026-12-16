import { describe, expect, it, vi } from 'vitest';
import {
  build_provider_request,
  create_ai_svc,
  extract_sse_delta,
} from '../../src/main/services/ai_svc.js';

function make_sse_response(chunks, status = 200) {
  const encoder = new TextEncoder();
  let idx = 0;
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => chunks.join(''),
    body: {
      getReader() {
        return {
          async read() {
            if (idx >= chunks.length) return { done: true, value: undefined };
            const value = encoder.encode(chunks[idx]);
            idx += 1;
            return { done: false, value };
          },
        };
      },
    },
  };
}

describe('ai_svc helpers', () => {
  it('builds Gemini SSE requests with x-goog-api-key and role mapping', () => {
    const req = build_provider_request({
      provider_id: 'gemini',
      model: 'gemini-2.5-flash',
      api_key: 'AIzaTest',
      messages: [
        { role: 'user', content: 'Hi' },
        { role: 'assistant', content: 'Hello' },
        { role: 'user', content: 'Next' },
      ],
    });

    expect(req.url).toContain('gemini-2.5-flash:streamGenerateContent?alt=sse');
    expect(req.headers['x-goog-api-key']).toBe('AIzaTest');
    const body = JSON.parse(req.body);
    expect(body.contents.map((c) => c.role)).toEqual(['user', 'model', 'user']);
  });

  it('extracts deltas from both OpenAI and Gemini SSE payloads', () => {
    expect(
      extract_sse_delta('openai', '{"choices":[{"delta":{"content":"Hel"}}]}'),
    ).toBe('Hel');
    expect(extract_sse_delta('openai', '[DONE]')).toBe('');
    expect(
      extract_sse_delta(
        'gemini',
        '{"candidates":[{"content":{"parts":[{"text":"lo!"}]}}]}',
      ),
    ).toBe('lo!');
  });
});

describe('create_ai_svc', () => {
  it('rejects missing API key for hosted providers without calling fetch', async () => {
    const fetch_fn = vi.fn();
    const svc = create_ai_svc({
      fetch_fn,
      get_api_key: async () => '',
      get_config: () => ({ ai_provider: 'gemini' }),
    });

    const res = await svc.send_message({
      messages: [{ role: 'user', content: 'Hello' }],
    });
    expect(res).toEqual({
      ok: false,
      text: '',
      error: 'Add your Google Gemini API key first',
    });
    expect(fetch_fn).not.toHaveBeenCalled();
  });

  it('streams split SSE chunks in order and emits start/chunk/done events', async () => {
    const events = [];
    const fetch_fn = vi
      .fn()
      .mockResolvedValue(
        make_sse_response([
          'data: {"choices":[{"delta":{"content":"Rip"}}]}\n\n',
          'data: {"choices":[{"delta":{"cont',
          'ent":"ple"}}]}\n\ndata: [DONE]\n\n',
        ]),
      );

    const svc = create_ai_svc({
      fetch_fn,
      get_api_key: async () => 'sk-test',
      get_config: () => ({ ai_provider: 'openai' }),
      on_stream_event: (evt) => events.push(evt),
    });

    const res = await svc.send_message({
      messages: [{ role: 'user', content: 'Name this app' }],
    });

    expect(res).toEqual({ ok: true, text: 'Ripple', error: '' });
    expect(events.map((e) => e.type)).toEqual([
      'start',
      'chunk',
      'chunk',
      'done',
    ]);
    expect(events[2].text).toBe('Ripple');
  });

  it('allows Ollama local requests without an API key', async () => {
    const fetch_fn = vi
      .fn()
      .mockResolvedValue(
        make_sse_response([
          'data: {"choices":[{"delta":{"content":"Local ok"}}]}\n\n',
        ]),
      );

    const svc = create_ai_svc({
      fetch_fn,
      get_api_key: async () => '',
      get_config: () => ({ ai_provider: 'ollama' }),
    });

    const res = await svc.send_message({
      messages: [{ role: 'user', content: 'Ping' }],
    });
    expect(res.ok).toBe(true);
    expect(res.text).toBe('Local ok');
  });
});

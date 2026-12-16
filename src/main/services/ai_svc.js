import {
  normalize_ai_messages,
  resolve_ai_provider,
} from '../../shared/ai_providers.js';

const default_system_prompt =
  'You are Ripple, a concise desktop assistant. Give direct, practical answers in plain text or short bullets suited for a compact overlay window.';

export function build_provider_request({
  provider_id,
  model,
  api_key,
  messages,
  system_prompt,
}) {
  const provider = resolve_ai_provider(provider_id);
  const active_model =
    (typeof model === 'string' && model.trim()) || provider.default_model;
  const sys =
    (typeof system_prompt === 'string' && system_prompt.trim()) ||
    default_system_prompt;

  if (provider.id === 'gemini') {
    const url = `${provider.base_url}/models/${encodeURIComponent(active_model)}:streamGenerateContent?alt=sse`;
    return {
      url,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': api_key,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sys }] },
        contents: messages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        })),
      }),
    };
  }

  const headers = { 'Content-Type': 'application/json' };
  if (api_key) {
    headers.Authorization = `Bearer ${api_key}`;
  }

  return {
    url: `${provider.base_url}/chat/completions`,
    headers,
    body: JSON.stringify({
      model: active_model,
      stream: true,
      messages: [{ role: 'system', content: sys }, ...messages],
    }),
  };
}

export function extract_sse_delta(provider_id, data_str) {
  const trimmed = data_str.trim();
  if (!trimmed || trimmed === '[DONE]') return '';
  try {
    const parsed = JSON.parse(trimmed);
    if (provider_id === 'gemini') {
      const parts = parsed?.candidates?.[0]?.content?.parts;
      if (!Array.isArray(parts)) return '';
      return parts
        .map((p) => (typeof p?.text === 'string' ? p.text : ''))
        .join('');
    }
    const delta = parsed?.choices?.[0]?.delta?.content;
    return typeof delta === 'string' ? delta : '';
  } catch {
    return '';
  }
}

export function create_ai_svc({
  fetch_fn = globalThis.fetch,
  get_api_key = async () => '',
  get_config = () => ({}),
  on_stream_event = null,
} = {}) {
  let active_ctrl = null;
  let req_seq = 0;

  function cancel() {
    if (!active_ctrl) return false;
    active_ctrl.abort();
    active_ctrl = null;
    return true;
  }

  async function send_message({ messages, provider_id, model } = {}) {
    const clean_messages = normalize_ai_messages(messages);
    if (clean_messages.length === 0) {
      return { ok: false, text: '', error: 'Enter a prompt first' };
    }

    const cfg = (await get_config()) || {};
    const provider = resolve_ai_provider(provider_id || cfg.ai_provider);
    const api_key = ((await get_api_key(provider.id)) || '').trim();

    if (provider.requires_key && !api_key) {
      return {
        ok: false,
        text: '',
        error: `Add your ${provider.label} API key first`,
      };
    }

    cancel();
    const ctrl = new AbortController();
    active_ctrl = ctrl;
    req_seq += 1;
    const run_id = req_seq;

    const req = build_provider_request({
      provider_id: provider.id,
      model: model || cfg.ai_model,
      api_key,
      messages: clean_messages,
      system_prompt: cfg.ai_system_prompt,
    });

    on_stream_event?.({ type: 'start', run_id, provider: provider.id });

    try {
      const res = await fetch_fn(req.url, {
        method: 'POST',
        headers: req.headers,
        body: req.body,
        signal: ctrl.signal,
      });

      if (!res.ok) {
        const err_text = await res.text().catch(() => '');
        const msg = `Provider error (${res.status})${err_text ? `: ${err_text.slice(0, 120)}` : ''}`;
        on_stream_event?.({ type: 'error', run_id, error: msg });
        return { ok: false, text: '', error: msg };
      }

      if (!res.body) {
        const msg = 'Empty response stream from provider';
        on_stream_event?.({ type: 'error', run_id, error: msg });
        return { ok: false, text: '', error: msg };
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let full_text = '';
      let stream_done = false;

      while (!stream_done) {
        const { done, value } = await reader.read();
        if (done) {
          stream_done = true;
          break;
        }
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const delta = extract_sse_delta(provider.id, line.slice(5));
          if (!delta) continue;
          full_text += delta;
          on_stream_event?.({ type: 'chunk', run_id, delta, text: full_text });
        }
      }

      if (buffer.startsWith('data:')) {
        const tail = extract_sse_delta(provider.id, buffer.slice(5));
        if (tail) {
          full_text += tail;
          on_stream_event?.({
            type: 'chunk',
            run_id,
            delta: tail,
            text: full_text,
          });
        }
      }

      on_stream_event?.({ type: 'done', run_id, text: full_text });
      return { ok: true, text: full_text, error: '' };
    } catch (err) {
      if (err?.name === 'AbortError') {
        on_stream_event?.({ type: 'aborted', run_id });
        return { ok: false, text: '', error: 'Cancelled', aborted: true };
      }
      const msg = err?.message || 'Network error reaching AI provider';
      on_stream_event?.({ type: 'error', run_id, error: msg });
      return { ok: false, text: '', error: msg };
    } finally {
      if (active_ctrl === ctrl) {
        active_ctrl = null;
      }
    }
  }

  return {
    send_message,
    cancel,
  };
}

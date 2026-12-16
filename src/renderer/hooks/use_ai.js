import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ai_providers,
  default_ai_provider,
  resolve_ai_provider,
} from '../../shared/ai_providers.js';

export function build_default_key_status() {
  const status = {};
  for (const id of Object.keys(ai_providers)) {
    status[id] = {
      has_key: !ai_providers[id].requires_key,
      requires_key: ai_providers[id].requires_key,
    };
  }
  return status;
}

export function update_assistant_msg(messages, target_id, content) {
  return messages.map((m) => (m.id === target_id ? { ...m, content } : m));
}

export function remove_empty_assistant(messages, target_id) {
  return messages.filter((m) => !(m.id === target_id && !m.content.trim()));
}

export function use_ai() {
  const [provider, set_provider] = useState(default_ai_provider);
  const [model, set_model] = useState('');
  const [messages, set_messages] = useState([]);
  const [streaming, set_streaming] = useState(false);
  const [key_status, set_key_status] = useState(() =>
    build_default_key_status(),
  );
  const [err, set_err] = useState('');

  const active_msg_id = useRef('');
  const messages_ref = useRef(messages);

  useEffect(() => {
    messages_ref.current = messages;
  }, [messages]);

  useEffect(() => {
    let active = true;

    window.ripple?.get_ai_key_status?.().then((status) => {
      if (active && status && typeof status === 'object') {
        set_key_status((prev) => ({ ...prev, ...status }));
      }
    });

    const unsub = window.ripple?.on_ai_stream?.((evt) => {
      if (!active || !evt || typeof evt !== 'object') return;
      const target_id = active_msg_id.current;

      if (evt.type === 'chunk' && target_id) {
        set_messages((prev) =>
          update_assistant_msg(prev, target_id, evt.text || ''),
        );
      } else if (evt.type === 'done') {
        if (target_id && typeof evt.text === 'string') {
          set_messages((prev) =>
            update_assistant_msg(prev, target_id, evt.text),
          );
        }
        active_msg_id.current = '';
        set_streaming(false);
      } else if (evt.type === 'error') {
        if (target_id) {
          set_messages((prev) => remove_empty_assistant(prev, target_id));
        }
        active_msg_id.current = '';
        set_streaming(false);
        set_err(evt.error || 'AI request failed');
      } else if (evt.type === 'aborted') {
        if (target_id) {
          set_messages((prev) => remove_empty_assistant(prev, target_id));
        }
        active_msg_id.current = '';
        set_streaming(false);
      }
    });

    return () => {
      active = false;
      unsub?.();
    };
  }, []);

  const select_provider = useCallback((next_id) => {
    const spec = resolve_ai_provider(next_id);
    set_provider(spec.id);
    set_model('');
    set_err('');
  }, []);

  const send_prompt = useCallback(
    async (raw_prompt) => {
      const prompt = typeof raw_prompt === 'string' ? raw_prompt.trim() : '';
      if (!prompt || streaming) return { ok: false };

      const now = Date.now();
      const user_msg = { id: `u_${now}`, role: 'user', content: prompt };
      const bot_id = `a_${now}`;
      const bot_msg = { id: bot_id, role: 'assistant', content: '' };

      const history_payload = [
        ...messages_ref.current.map((m) => ({
          role: m.role,
          content: m.content,
        })),
        { role: 'user', content: prompt },
      ];

      active_msg_id.current = bot_id;
      set_err('');
      set_streaming(true);
      set_messages((prev) => [...prev, user_msg, bot_msg]);

      if (!window.ripple?.send_ai_message) {
        active_msg_id.current = '';
        set_streaming(false);
        set_messages((prev) => remove_empty_assistant(prev, bot_id));
        set_err('AI bridge unavailable');
        return { ok: false };
      }

      try {
        const res = await window.ripple.send_ai_message({
          messages: history_payload,
          provider_id: provider,
          model,
        });

        if (!res?.ok) {
          active_msg_id.current = '';
          set_streaming(false);
          set_messages((prev) => remove_empty_assistant(prev, bot_id));
          if (!res?.aborted) {
            set_err(res?.error || 'AI request failed');
          }
          return { ok: false };
        }

        if (typeof res.text === 'string' && res.text) {
          set_messages((prev) => update_assistant_msg(prev, bot_id, res.text));
        }
        active_msg_id.current = '';
        set_streaming(false);
        return { ok: true };
      } catch (ex) {
        active_msg_id.current = '';
        set_streaming(false);
        set_messages((prev) => remove_empty_assistant(prev, bot_id));
        set_err(ex?.message || 'AI request failed');
        return { ok: false };
      }
    },
    [streaming, provider, model],
  );

  const cancel_stream = useCallback(async () => {
    await window.ripple?.cancel_ai_stream?.();
    if (active_msg_id.current) {
      const target_id = active_msg_id.current;
      set_messages((prev) => remove_empty_assistant(prev, target_id));
      active_msg_id.current = '';
    }
    set_streaming(false);
  }, []);

  const save_key = useCallback(async (provider_id, raw_key) => {
    set_err('');
    const res = await window.ripple?.set_ai_key?.(provider_id, raw_key);
    if (res?.status) {
      set_key_status((prev) => ({ ...prev, ...res.status }));
    }
    if (!res?.ok) {
      set_err(res?.error || 'Could not save API key');
      return false;
    }
    return true;
  }, []);

  const remove_key = useCallback(async (provider_id) => {
    set_err('');
    const res = await window.ripple?.delete_ai_key?.(provider_id);
    if (res?.status) {
      set_key_status((prev) => ({ ...prev, ...res.status }));
    }
    return Boolean(res?.ok);
  }, []);

  const clear_messages = useCallback(() => {
    if (streaming) return;
    set_messages([]);
    set_err('');
  }, [streaming]);

  const active_spec = resolve_ai_provider(provider);
  const has_active_key = Boolean(key_status[active_spec.id]?.has_key);

  return {
    provider: active_spec.id,
    provider_spec: active_spec,
    model,
    set_model,
    select_provider,
    messages,
    streaming,
    key_status,
    has_active_key,
    err,
    set_err,
    send_prompt,
    cancel_stream,
    save_key,
    remove_key,
    clear_messages,
  };
}

import { useEffect, useRef, useState } from 'react';
import { ai_providers } from '../../shared/ai_providers.js';

const provider_list = Object.values(ai_providers);

export default function AITab({
  provider = 'gemini',
  provider_spec = ai_providers.gemini,
  model = '',
  messages = [],
  streaming = false,
  has_active_key = false,
  err = '',
  is_active = false,
  on_select_provider,
  on_change_model,
  on_send,
  on_cancel,
  on_save_key,
  on_remove_key,
  on_clear,
  on_clear_err,
  on_copy_reply,
}) {
  const [prompt, set_prompt] = useState('');
  const [show_cfg, set_show_cfg] = useState(false);
  const [key_draft, set_key_draft] = useState('');
  const [saving_key, set_saving_key] = useState(false);
  const [copied_id, set_copied_id] = useState('');

  const list_ref = useRef(null);
  const input_ref = useRef(null);
  const key_ref = useRef(null);
  const copy_timer = useRef(null);

  useEffect(() => {
    if (!is_active) {
      input_ref.current?.blur();
      key_ref.current?.blur();
    }
  }, [is_active]);

  useEffect(() => {
    const el = list_ref.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, streaming]);

  useEffect(() => {
    set_key_draft('');
  }, [provider]);

  useEffect(() => {
    return () => clearTimeout(copy_timer.current);
  }, []);

  const handle_submit = async (e) => {
    e.preventDefault();
    if (streaming) {
      on_cancel?.();
      input_ref.current?.focus();
      return;
    }
    const text = prompt.trim();
    if (!text) return;
    if (provider_spec.requires_key && !has_active_key) {
      set_show_cfg(true);
      return;
    }
    set_prompt('');
    input_ref.current?.focus();
    const res = await on_send?.(text);
    if (!res?.ok) {
      set_prompt(text);
    }
  };

  const handle_save_key = async (e) => {
    e.preventDefault();
    const val = key_draft.trim();
    if (!val || saving_key) return;
    set_saving_key(true);
    const ok = await on_save_key?.(provider, val);
    set_saving_key(false);
    if (ok) {
      set_key_draft('');
      set_show_cfg(false);
    }
  };

  const handle_remove_key = async () => {
    if (saving_key) return;
    set_saving_key(true);
    await on_remove_key?.(provider);
    set_saving_key(false);
  };

  const handle_copy = (msg) => {
    if (!msg.content) return;
    on_copy_reply?.(msg.content);
    set_copied_id(msg.id);
    clearTimeout(copy_timer.current);
    copy_timer.current = setTimeout(() => set_copied_id(''), 1400);
  };

  return (
    <div className="ai_wrap">
      <div className="ai_head">
        <div className="ai_head_left" data-no-swipe="true">
          <select
            className="ai_select"
            aria-label="AI provider"
            value={provider}
            disabled={streaming}
            onChange={(e) => on_select_provider?.(e.target.value)}
          >
            {provider_list.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="ai_head_actions" data-no-swipe="true">
          <button
            type="button"
            className="ai_pill_btn"
            onClick={() => set_show_cfg((v) => !v)}
          >
            <span
              className={`ai_key_dot${has_active_key ? ' is_ready' : ''}`}
            />
            {show_cfg ? 'Done' : provider_spec.requires_key ? 'Key' : 'Model'}
          </button>
          <button
            type="button"
            className="ai_pill_btn"
            disabled={streaming || messages.length === 0}
            onClick={() => on_clear?.()}
          >
            Clear
          </button>
        </div>
      </div>

      {show_cfg && (
        <div className="ai_cfg_panel" data-no-swipe="true">
          {provider_spec.requires_key ? (
            <form className="ai_cfg_row" onSubmit={handle_save_key}>
              <input
                ref={key_ref}
                type="password"
                className="ai_cfg_input"
                aria-label={`${provider_spec.label} API key`}
                value={key_draft}
                placeholder={
                  has_active_key
                    ? 'Key saved (paste to replace)'
                    : provider_spec.placeholder
                }
                onChange={(e) => set_key_draft(e.target.value)}
              />
              <button
                type="submit"
                className="ai_cfg_btn"
                disabled={saving_key || !key_draft.trim()}
              >
                Save
              </button>
              {has_active_key && (
                <button
                  type="button"
                  className="ai_cfg_del"
                  disabled={saving_key}
                  onClick={handle_remove_key}
                >
                  Del
                </button>
              )}
            </form>
          ) : (
            <div className="ai_cfg_note">
              Local Ollama at 127.0.0.1:11434 — no API key needed
            </div>
          )}

          <div className="ai_cfg_row">
            <input
              type="text"
              className="ai_cfg_input"
              aria-label="Custom model override"
              value={model}
              placeholder={`Model (default: ${provider_spec.default_model})`}
              onChange={(e) => on_change_model?.(e.target.value)}
            />
          </div>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="ai_empty">
          <span>
            {has_active_key
              ? `Ask ${provider_spec.label} anything`
              : `Add your ${provider_spec.label} API key to start`}
          </span>
          {!has_active_key && provider_spec.requires_key && !show_cfg && (
            <button
              type="button"
              className="ai_setup_btn"
              data-no-swipe="true"
              onClick={() => set_show_cfg(true)}
            >
              Set API Key
            </button>
          )}
        </div>
      ) : (
        <div ref={list_ref} className="ai_messages">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`ai_msg ${msg.role === 'user' ? 'is_user' : 'is_assistant'}`}
            >
              <div className="ai_bubble">
                {msg.content ||
                  (streaming && msg.role === 'assistant' ? 'Thinking...' : '')}
              </div>
              {msg.role === 'assistant' && msg.content && !streaming && (
                <div className="ai_msg_foot">
                  <button
                    type="button"
                    className="ai_copy_btn"
                    data-no-swipe="true"
                    onClick={() => handle_copy(msg)}
                  >
                    {copied_id === msg.id ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {err && <div className="ai_err">{err}</div>}

      <form className="ai_form" onSubmit={handle_submit} data-no-swipe="true">
        <input
          ref={input_ref}
          type="text"
          aria-label="Ask AI"
          className="ai_input"
          value={prompt}
          maxLength={2000}
          placeholder={
            streaming ? 'Generating reply...' : `Ask ${provider_spec.label}...`
          }
          readOnly={streaming}
          onChange={(e) => {
            if (streaming) return;
            set_prompt(e.target.value);
            if (err) on_clear_err?.();
          }}
        />
        {streaming ? (
          <button type="submit" className="ai_send_btn is_stop">
            Stop
          </button>
        ) : (
          <button
            type="submit"
            className="ai_send_btn"
            disabled={!prompt.trim()}
          >
            Send
          </button>
        )}
      </form>
    </div>
  );
}

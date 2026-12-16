export const ai_providers = {
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    default_model: 'gemini-2.5-flash',
    base_url: 'https://generativelanguage.googleapis.com/v1beta',
    requires_key: true,
    placeholder: 'AIza...',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    default_model: 'gpt-4o-mini',
    base_url: 'https://api.openai.com/v1',
    requires_key: true,
    placeholder: 'sk-...',
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    default_model: 'google/gemini-2.5-flash',
    base_url: 'https://openrouter.ai/api/v1',
    requires_key: true,
    placeholder: 'sk-or-...',
  },
  ollama: {
    id: 'ollama',
    label: 'Ollama (Local)',
    default_model: 'llama3.2',
    base_url: 'http://127.0.0.1:11434/v1',
    requires_key: false,
    placeholder: 'No key required',
  },
};

export const default_ai_provider = 'gemini';
export const max_ai_history = 12;

export function resolve_ai_provider(provider_id) {
  return ai_providers[provider_id] || ai_providers[default_ai_provider];
}

export function normalize_ai_messages(raw_messages) {
  if (!Array.isArray(raw_messages)) return [];
  return raw_messages
    .filter(
      (m) =>
        m &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0,
    )
    .slice(-max_ai_history)
    .map((m) => ({
      role: m.role,
      content: m.content.trim().slice(0, 8000),
    }));
}

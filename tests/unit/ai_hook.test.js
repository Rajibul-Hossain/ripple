import { describe, expect, it } from 'vitest';
import {
  build_default_key_status,
  remove_empty_assistant,
  update_assistant_msg,
} from '../../src/renderer/hooks/use_ai.js';

describe('use_ai state helpers', () => {
  it('initializes key status with hosted providers false and Ollama true', () => {
    const status = build_default_key_status();
    expect(status.gemini).toEqual({ has_key: false, requires_key: true });
    expect(status.openai).toEqual({ has_key: false, requires_key: true });
    expect(status.openrouter).toEqual({ has_key: false, requires_key: true });
    expect(status.ollama).toEqual({ has_key: true, requires_key: false });
  });

  it('updates streaming assistant text by ID and strips empty placeholders on error', () => {
    const initial = [
      { id: 'u_1', role: 'user', content: 'Explain IPC' },
      { id: 'a_1', role: 'assistant', content: '' },
    ];

    const streamed = update_assistant_msg(
      initial,
      'a_1',
      'IPC bridges main and renderer.',
    );
    expect(streamed[1].content).toBe('IPC bridges main and renderer.');

    const cleaned = remove_empty_assistant(initial, 'a_1');
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0].id).toBe('u_1');
  });
});

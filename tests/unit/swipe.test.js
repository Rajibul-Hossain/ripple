import { describe, expect, it } from 'vitest';
import {
  calc_swipe_delta,
  is_interactive_node,
  should_lock_horizontal,
} from '../../src/renderer/hooks/use_swipe.js';

describe('is_interactive_node', () => {
  it('detects form controls and nested children inside buttons', () => {
    const button = { nodeType: 1, tagName: 'BUTTON', parentElement: null };
    const span_in_button = {
      nodeType: 1,
      tagName: 'SPAN',
      parentElement: button,
    };
    const plain_div = { nodeType: 1, tagName: 'DIV', parentElement: null };

    expect(is_interactive_node(button)).toBe(true);
    expect(is_interactive_node(span_in_button)).toBe(true);
    expect(is_interactive_node(plain_div)).toBe(false);
  });

  it('respects data-no-swipe attribute on ancestor nodes', () => {
    const wrapper = {
      nodeType: 1,
      tagName: 'DIV',
      getAttribute: (name) => (name === 'data-no-swipe' ? 'true' : null),
      parentElement: null,
    };
    const child = { nodeType: 1, tagName: 'P', parentElement: wrapper };

    expect(is_interactive_node(child)).toBe(true);
  });
});

describe('should_lock_horizontal', () => {
  it('locks only when horizontal movement clears deadzone and beats vertical drift', () => {
    expect(should_lock_horizontal(5, 0)).toBe(false);
    expect(should_lock_horizontal(12, 14)).toBe(false);
    expect(should_lock_horizontal(14, 4)).toBe(true);
    expect(should_lock_horizontal(-18, 6)).toBe(true);
  });
});

describe('calc_swipe_delta', () => {
  it('advances tab on drags past distance threshold', () => {
    expect(calc_swipe_delta(-65, 300)).toBe(1);
    expect(calc_swipe_delta(65, 300)).toBe(-1);
    expect(calc_swipe_delta(-20, 300)).toBe(0);
  });

  it('advances tab on quick short flicks by velocity', () => {
    expect(calc_swipe_delta(-28, 40)).toBe(1);
    expect(calc_swipe_delta(30, 50)).toBe(-1);
    expect(calc_swipe_delta(-15, 20)).toBe(0);
  });
});

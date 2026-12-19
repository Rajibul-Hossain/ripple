import { describe, expect, it, vi } from 'vitest';
import {
  extract_drop_text,
  format_bytes,
  ingest_data_transfer,
} from '../../src/renderer/utils/drop_extract.js';

describe('drop_extract', () => {
  it('formats byte sizes cleanly', () => {
    expect(format_bytes(0)).toBe('0 B');
    expect(format_bytes(512)).toBe('512 B');
    expect(format_bytes(2048)).toBe('2.0 KB');
    expect(format_bytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });

  it('prefers non-comment text/uri-list entries over plain text', () => {
    const dt = {
      getData: (type) =>
        type === 'text/uri-list'
          ? '# comment\nhttps://github.com/Rajibul-Hossain/ripple\n'
          : 'fallback text',
    };
    expect(extract_drop_text(dt)).toBe(
      'https://github.com/Rajibul-Hossain/ripple',
    );
  });

  it('ingests local OS file paths via get_path_for_file', async () => {
    const fake_file = {
      name: 'slides.pdf',
      size: 1024,
      type: 'application/pdf',
    };
    const api = {
      get_path_for_file: vi.fn(() => 'C:\\Users\\HP\\Downloads\\slides.pdf'),
      add_shelf_files: vi.fn(async () => ({
        ok: true,
        added: [{ id: 'item_1', name: 'slides.pdf' }],
      })),
    };

    const res = await ingest_data_transfer(
      { files: [fake_file], getData: () => '' },
      api,
    );

    expect(api.add_shelf_files).toHaveBeenCalledWith([
      'C:\\Users\\HP\\Downloads\\slides.pdf',
    ]);
    expect(res).toEqual({ ok: true, first_id: 'item_1', count: 1, error: '' });
  });

  it('falls back to add_shelf_buffer for virtual browser drops without disk path', async () => {
    const bytes = new Uint8Array([104, 105]);
    const virtual_file = {
      name: 'clip.png',
      size: 2,
      type: 'image/png',
      arrayBuffer: async () => bytes.buffer,
    };
    const api = {
      get_path_for_file: vi.fn(() => ''),
      add_shelf_buffer: vi.fn(async () => ({
        ok: true,
        item: { id: 'buf_1', name: 'clip.png' },
      })),
    };

    const res = await ingest_data_transfer(
      { files: [virtual_file], getData: () => '' },
      api,
    );

    expect(api.add_shelf_buffer).toHaveBeenCalledWith({
      name: 'clip.png',
      mime: 'image/png',
      base64: 'aGk=',
    });
    expect(res).toEqual({ ok: true, first_id: 'buf_1', count: 1, error: '' });
  });

  it('falls back to add_shelf_text when no files are dropped', async () => {
    const api = {
      get_path_for_file: vi.fn(() => ''),
      add_shelf_text: vi.fn(async () => ({
        ok: true,
        item: { id: 'txt_1', name: 'snippet.txt' },
      })),
    };

    const res = await ingest_data_transfer(
      {
        files: [],
        getData: (type) => (type === 'text/plain' ? 'Hello Ripple' : ''),
      },
      api,
    );

    expect(api.add_shelf_text).toHaveBeenCalledWith('Hello Ripple');
    expect(res).toEqual({ ok: true, first_id: 'txt_1', count: 1, error: '' });
  });
});

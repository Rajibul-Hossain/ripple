import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  create_shelf_svc,
  sanitize_filename,
} from '../../src/main/services/shelf_svc.js';

const temp_dirs = [];

function make_temp_dir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ripple-shelf-'));
  temp_dirs.push(dir);
  return dir;
}

afterEach(() => {
  while (temp_dirs.length > 0) {
    const dir = temp_dirs.pop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('shelf_svc', () => {
  it('sanitizes unsafe filenames safely', () => {
    expect(sanitize_filename('..\\..\\evil:<name>.png')).toBe(
      'evil__name_.png',
    );
    expect(sanitize_filename('   ', 'txt')).toBe('drop.txt');
  });

  it('adds local OS files without duplicating or deleting originals on remove', async () => {
    const data_dir = make_temp_dir();
    const user_dir = make_temp_dir();
    const sample_pdf = path.join(user_dir, 'notes.pdf');
    fs.writeFileSync(sample_pdf, 'pdf-bytes');

    const on_change = vi.fn();
    const svc = create_shelf_svc({ data_dir, on_change });

    const res = await svc.add_files([sample_pdf]);
    expect(res.ok).toBe(true);
    expect(res.items).toHaveLength(1);
    expect(res.items[0]).toMatchObject({
      kind: 'file',
      name: 'notes.pdf',
      ext: 'pdf',
      managed: false,
      source: 'pc',
    });

    // Adding same file again bumps it instead of duplicating
    await svc.add_files([sample_pdf]);
    expect(svc.get_items()).toHaveLength(1);

    // Removing from shelf must never touch the user's original file
    await svc.remove_item(res.items[0].id);
    expect(svc.get_items()).toHaveLength(0);
    expect(fs.existsSync(sample_pdf)).toBe(true);
  });

  it('stages dropped links, text snippets, and virtual buffers and cleans them up on clear', async () => {
    const data_dir = make_temp_dir();
    const svc = create_shelf_svc({ data_dir });

    const link_res = await svc.add_text(
      'https://github.com/Rajibul-Hossain/ripple',
    );
    expect(link_res.ok).toBe(true);
    expect(link_res.item.kind).toBe('link');
    expect(link_res.item.managed).toBe(true);

    const buf_res = await svc.add_buffer({
      name: 'clip.png',
      mime: 'image/png',
      base64: Buffer.from('fake-png-data').toString('base64'),
    });
    expect(buf_res.ok).toBe(true);
    expect(buf_res.item.kind).toBe('image');

    const internal_link = svc.get_internal_item(link_res.item.id);
    const internal_img = svc.get_internal_item(buf_res.item.id);
    expect(fs.existsSync(internal_link.file_path)).toBe(true);
    expect(fs.existsSync(internal_img.file_path)).toBe(true);

    await svc.clear();
    await new Promise((r) => setTimeout(r, 30));
    expect(svc.get_items()).toHaveLength(0);
    expect(fs.existsSync(internal_link.file_path)).toBe(false);
    expect(fs.existsSync(internal_img.file_path)).toBe(false);
  });

  it('registers phone uploads and executes synchronous native startDrag', async () => {
    const data_dir = make_temp_dir();
    const fake_icon = { isEmpty: () => false };
    const reveal_fn = vi.fn();

    const svc = create_shelf_svc({
      data_dir,
      create_fallback_icon: () => fake_icon,
      reveal_fn,
    });

    const uploaded_path = path.join(svc.get_shelf_dir(), 'phone_pic.jpg');
    fs.writeFileSync(uploaded_path, 'jpg-bytes');

    const reg = await svc.register_staged_file({
      file_path: uploaded_path,
      name: 'IMG_0042.jpg',
      mime: 'image/jpeg',
      source: 'phone',
    });

    expect(reg.ok).toBe(true);
    expect(reg.item).toMatchObject({
      kind: 'image',
      name: 'IMG_0042.jpg',
      source: 'phone',
      managed: true,
    });

    const web_contents = { startDrag: vi.fn() };
    expect(svc.start_drag(web_contents, reg.item.id)).toBe(true);
    expect(web_contents.startDrag).toHaveBeenCalledWith({
      file: uploaded_path,
      icon: fake_icon,
    });

    expect(svc.reveal_item(reg.item.id)).toBe(true);
    expect(reveal_fn).toHaveBeenCalledWith(uploaded_path);
  });
});

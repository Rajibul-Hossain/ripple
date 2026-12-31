import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  create_context_registry,
  normalize_os_context,
} from '../../src/renderer/context/context_registry.js';
import {
  build_dialog_attach_files,
  file_dialog_plugin,
} from '../../src/renderer/context/file_dialog_plugin.js';
import { create_dialog_warp_svc } from '../../src/main/services/dialog_warp_svc.js';

describe('context_registry', () => {
  it('resolves plugins strictly by priority and respects enabled_map', () => {
    const low = {
      id: 'app_pair',
      match: () => true,
      build_pill: () => ({ label: 'pair' }),
    };
    const high = {
      id: 'file_dialog',
      match: (ctx) => ctx.is_file_dialog,
      build_panel: () => ({ kind: 'warp' }),
    };

    const reg = create_context_registry([low, high]);
    const ctx = normalize_os_context({
      hwnd: 1234,
      proc: 'msedge',
      is_file_dialog: true,
      dialog_kind: 'open',
    });

    expect(reg.resolve(ctx)?.id).toBe('file_dialog');
    expect(reg.resolve(ctx, {}, { file_dialog: false })?.id).toBe('app_pair');
  });
});

describe('file_dialog_plugin', () => {
  it('merges recent files with Shelf files on Open dialogs and strips files on Save As', () => {
    const merged = build_dialog_attach_files(
      [
        {
          path: 'C:\\Users\\Me\\Downloads\\report.pdf',
          name: 'report.pdf',
          source: 'Downloads',
        },
      ],
      [
        {
          kind: 'file',
          path: 'c:\\users\\me\\downloads\\report.pdf',
          name: 'report.pdf',
        },
        { kind: 'file', path: 'D:\\Projects\\spec.png', name: 'spec.png' },
        { kind: 'text', text: 'ignore plain text' },
      ],
    );

    expect(merged).toHaveLength(2);
    expect(merged[0].source).toBe('Downloads');
    expect(merged[1]).toMatchObject({
      name: 'spec.png',
      ext: 'png',
      source: 'Shelf',
    });

    const open_ctx = normalize_os_context({
      hwnd: 444,
      proc: 'chrome',
      title: 'Open',
      is_file_dialog: true,
      dialog_kind: 'open',
    });
    const save_ctx = normalize_os_context({
      hwnd: 555,
      proc: 'code',
      title: 'Save As',
      is_file_dialog: true,
      dialog_kind: 'save',
    });

    const state = {
      dialog_targets: {
        folders: [
          { path: 'D:\\Codes\\ripple', label: 'ripple', source: 'explorer' },
        ],
        recent_files: [
          {
            path: 'C:\\Users\\Me\\Downloads\\shot.png',
            name: 'shot.png',
            source: 'Screenshots',
          },
        ],
      },
      shelf_items: [],
      dismissed_hwnd: 0,
    };

    expect(file_dialog_plugin.match(open_ctx, state)).toBe(true);
    expect(
      file_dialog_plugin.match(open_ctx, { ...state, dismissed_hwnd: 444 }),
    ).toBe(false);

    const open_panel = file_dialog_plugin.build_panel(open_ctx, state);
    expect(open_panel.files).toHaveLength(1);
    expect(open_panel.height).toBe(152);

    const save_panel = file_dialog_plugin.build_panel(save_ctx, state);
    expect(save_panel.files).toHaveLength(0);
    expect(save_panel.height).toBe(104);
  });
});

describe('dialog_warp_svc', () => {
  let tmp_home = '';

  beforeEach(async () => {
    tmp_home = await fs.mkdtemp(path.join(os.tmpdir(), 'ripple-warp-'));
    await fs.mkdir(path.join(tmp_home, 'Downloads'), { recursive: true });
    await fs.mkdir(path.join(tmp_home, 'Desktop'), { recursive: true });
  });

  afterEach(async () => {
    if (tmp_home) {
      await fs.rm(tmp_home, { recursive: true, force: true });
    }
  });

  it('deduplicates Explorer folders, filters temp files, and preserves Save As filename on warp', async () => {
    const dl_dir = path.join(tmp_home, 'Downloads');
    const keep_file = path.join(dl_dir, 'notes.pdf');
    const tmp_file = path.join(dl_dir, 'partial.crdownload');
    await fs.writeFile(keep_file, 'pdf');
    await fs.writeFile(tmp_file, 'partial');

    const helper_client = {
      request_explorer_folders: vi.fn(async () => [dl_dir, tmp_home]),
      request_dialog_warp: vi.fn(async () => ({ ok: true, mode: 'folder' })),
    };

    const svc = create_dialog_warp_svc({
      helper_client,
      home_dir: tmp_home,
    });

    const targets = await svc.get_targets();
    const dl_matches = targets.folders.filter(
      (f) => f.path.toLowerCase() === dl_dir.toLowerCase(),
    );
    expect(dl_matches).toHaveLength(1);
    expect(dl_matches[0].source).toBe('explorer');
    expect(targets.recent_files.map((f) => f.name)).toEqual(['notes.pdf']);

    await svc.warp({
      hwnd: 999,
      target_path: dl_dir,
      is_file: false,
      dialog_kind: 'save',
    });

    expect(helper_client.request_dialog_warp).toHaveBeenCalledWith({
      hwnd: 999,
      target_path: dl_dir,
      is_file: false,
      preserve_name: true,
    });
  });
});

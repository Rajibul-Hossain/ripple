import { EventEmitter } from 'node:events';
import { describe, expect, it, vi } from 'vitest';
import {
  create_win_media,
  empty_media,
  normalize_media_state,
  parse_media_line,
} from '../../src/main/platform/win32/media.js';
import {
  create_platform_media,
  resolve_win_media_script,
} from '../../src/main/platform/index.js';

function create_fake_child(responder) {
  const child = new EventEmitter();
  const stdout = new EventEmitter();
  stdout.setEncoding = vi.fn();

  child.killed = false;
  child.stdout = stdout;
  child.stdin = {
    writable: true,
    write: vi.fn((chunk) => {
      const cmd = String(chunk).trim();
      const reply = responder(cmd);
      if (reply !== null) {
        queueMicrotask(() => stdout.emit('data', `${reply}\n`));
      }
    }),
    end: vi.fn(),
  };
  child.kill = vi.fn(() => {
    child.killed = true;
    child.emit('exit', 0);
  });

  return child;
}

describe('media state parsing', () => {
  it('normalizes active track payloads and strips unsafe artwork URLs', () => {
    const res = normalize_media_state({
      active: true,
      playing: true,
      title: '  Photograph  ',
      artist: 'Ed Sheeran',
      album: 'x',
      app: 'Spotify.exe',
      art: 'https://evil.example/track.png',
    });

    expect(res).toEqual({
      active: true,
      playing: true,
      title: 'Photograph',
      artist: 'Ed Sheeran',
      album: 'x',
      app: 'Spotify.exe',
      art: '',
    });
  });

  it('preserves valid base64 data:image artwork and falls back on bad JSON', () => {
    const line = JSON.stringify({
      active: true,
      playing: false,
      title: 'Apocalypse',
      artist: 'Cigarettes After Sex',
      art: 'data:image/jpeg;base64,abc123',
    });

    expect(parse_media_line(line)).toMatchObject({
      active: true,
      playing: false,
      title: 'Apocalypse',
      art: 'data:image/jpeg;base64,abc123',
    });
    expect(parse_media_line('{broken')).toEqual(empty_media);
  });
});

describe('create_win_media', () => {
  it('serializes state and playback commands through a single child process', async () => {
    const seen = [];
    const child = create_fake_child((cmd) => {
      seen.push(cmd);
      if (cmd === 'quit') return null;
      return JSON.stringify({
        active: true,
        playing: cmd !== 'play_pause',
        title: cmd === 'next' ? 'Track 2' : 'Track 1',
        artist: 'Artist',
      });
    });

    const spawn_fn = vi.fn(() => child);
    const media = create_win_media({
      script_path: 'C:/ripple/scripts/win_media.ps1',
      spawn_fn,
    });

    const s1 = await media.get_state();
    const s2 = await media.control('play_pause');
    const s3 = await media.control('next');
    const invalid = await media.control('rm -rf');

    expect(spawn_fn).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(['state', 'play_pause', 'next']);
    expect(s1.playing).toBe(true);
    expect(s2.playing).toBe(false);
    expect(s3.title).toBe('Track 2');
    expect(invalid).toEqual(empty_media);

    media.dispose();
    expect(child.kill).toHaveBeenCalledTimes(1);
  });
});

describe('platform media router', () => {
  it('resolves dev vs packaged script path and returns noop adapter on non-win32', async () => {
    expect(
      resolve_win_media_script({
        is_packaged: false,
        resources_path: 'R',
        cwd: 'C:/proj',
      }),
    ).toContain('win_media.ps1');

    const mac_media = create_platform_media({ platform: 'darwin' });
    expect(await mac_media.get_state()).toEqual(empty_media);
    expect(await mac_media.control('play_pause')).toEqual(empty_media);
  });
});

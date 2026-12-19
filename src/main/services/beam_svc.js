import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import QRCode from 'qrcode';
import { sanitize_filename } from './shelf_svc.js';

const virtual_iface_re =
  /vethernet|wsl|hyper-v|docker|vbox|virtualbox|vmware|tailscale|zerotier|wireguard|privado|nord|proton|vpn|tap|tun|loopback|bluetooth|hamachi/i;
const wifi_iface_re = /wi-?fi|wlan|wireless/i;
const ethernet_iface_re = /ethernet|eth\d|lan|en\d/i;

function is_private_172(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4 || parts[0] !== '172') return false;
  const second = Number(parts[1]);
  return second >= 16 && second <= 31;
}

function is_cgnat_100(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4 || parts[0] !== '100') return false;
  const second = Number(parts[1]);
  return second >= 64 && second <= 127;
}

export function rank_lan_interfaces(raw_ifaces = os.networkInterfaces()) {
  const seen = new Set();
  const candidates = [];

  for (const [name, entries] of Object.entries(raw_ifaces || {})) {
    if (!Array.isArray(entries)) continue;
    for (const info of entries) {
      if (!info || info.internal) continue;
      if (info.family !== 'IPv4' && info.family !== 4) continue;
      const address = String(info.address || '').trim();
      if (!address || address.startsWith('169.254.') || seen.has(address)) {
        continue;
      }
      seen.add(address);

      const is_virtual = virtual_iface_re.test(name) || is_cgnat_100(address);
      let score = 0;

      if (is_virtual) {
        score -= 60;
      } else if (wifi_iface_re.test(name)) {
        score += 50;
      } else if (ethernet_iface_re.test(name)) {
        score += 40;
      }

      if (address.startsWith('192.168.')) score += 30;
      else if (address.startsWith('10.')) score += 20;
      else if (is_private_172(address)) score += 15;
      else if (is_cgnat_100(address)) score -= 25;

      candidates.push({
        name,
        address,
        virtual: is_virtual,
        score,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return candidates;
}

function tokens_equal(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const buf_a = Buffer.from(a, 'utf8');
  const buf_b = Buffer.from(b, 'utf8');
  if (buf_a.length !== buf_b.length || buf_a.length === 0) return false;
  return crypto.timingSafeEqual(buf_a, buf_b);
}

function ascii_fallback_name(name) {
  return name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_') || 'file';
}

function render_mobile_html(token) {
  const safe_token = JSON.stringify(token);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
<title>Ripple Portal</title>
<style>
  :root {
    color-scheme: dark;
    --bg: #09090b;
    --card: #141418;
    --border: rgba(255,255,255,0.09);
    --text: #f4f4f5;
    --muted: #a1a1aa;
    --accent: #38bdf8;
    --green: #4ade80;
    --danger: #f87171;
  }
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  body {
    margin: 0;
    padding: 18px 16px 40px;
    background: var(--bg);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    line-height: 1.4;
  }
  .wrap { max-width: 520px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; }
  .head { display: flex; align-items: center; justify-content: space-between; }
  .brand { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; }
  .status { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted); }
  .dot { width: 8px; height: 8px; border-radius: 99px; background: var(--green); box-shadow: 0 0 8px rgba(74,222,128,0.65); }
  .dot.off { background: var(--danger); box-shadow: none; }
  .card {
    background: var(--card);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .card_title { font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
  .upload_btn {
    display: flex; align-items: center; justify-content: center; gap: 8px;
    width: 100%; padding: 14px 16px; border-radius: 12px;
    background: var(--accent); color: #05131d; font-weight: 700; font-size: 15px;
    border: none; cursor: pointer;
  }
  .upload_btn:active { opacity: 0.85; }
  .upload_btn:disabled { opacity: 0.5; }
  .progress_bar { width: 100%; height: 6px; border-radius: 99px; background: rgba(255,255,255,0.08); overflow: hidden; display: none; }
  .progress_bar.show { display: block; }
  .progress_fill { height: 100%; width: 0%; background: var(--green); transition: width 120ms linear; }
  .msg { font-size: 12px; color: var(--muted); min-height: 16px; }
  .msg.ok { color: var(--green); }
  .msg.err { color: var(--danger); }
  .note_row { display: flex; gap: 8px; }
  .note_input {
    flex: 1; min-width: 0; padding: 10px 12px; border-radius: 10px;
    border: 1px solid var(--border); background: #0d0d11; color: var(--text); font-size: 14px;
  }
  .note_btn {
    padding: 0 14px; border-radius: 10px; border: 1px solid var(--border);
    background: rgba(255,255,255,0.08); color: var(--text); font-weight: 600; font-size: 13px; cursor: pointer;
  }
  .list { display: flex; flex-direction: column; gap: 8px; }
  .item {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding: 11px 12px; border-radius: 12px; background: rgba(255,255,255,0.03);
    border: 1px solid var(--border);
  }
  .item.is_focus { border-color: rgba(56,189,248,0.65); background: rgba(56,189,248,0.08); }
  .item_meta { min-width: 0; flex: 1; }
  .item_name { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .item_sub { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .item_actions { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .pill_btn {
    padding: 7px 11px; border-radius: 9px; font-size: 12px; font-weight: 600;
    text-decoration: none; border: 1px solid var(--border);
    background: rgba(255,255,255,0.08); color: var(--text); cursor: pointer;
  }
  .pill_btn.primary { background: var(--accent); color: #05131d; border-color: transparent; }
  .empty { text-align: center; padding: 18px 8px; color: var(--muted); font-size: 13px; }
</style>
</head>
<body>
<div class="wrap">
  <div class="head">
    <div class="brand">Ripple Portal</div>
    <div class="status"><span id="dot" class="dot"></span><span id="conn">Connected</span></div>
  </div>

  <div class="card">
    <div class="card_title">Send to PC Notch</div>
    <input id="file_input" type="file" multiple hidden />
    <button id="pick_btn" class="upload_btn" type="button">Send Photos or Files</button>
    <div id="prog" class="progress_bar"><div id="prog_fill" class="progress_fill"></div></div>
    <div class="note_row">
      <input id="note_input" class="note_input" type="text" placeholder="Send a link or note to PC..." />
      <button id="note_btn" class="note_btn" type="button">Send</button>
    </div>
    <div id="msg" class="msg">Files drop straight onto your Windows notch.</div>
  </div>

  <div class="card">
    <div class="card_title">On Your PC Shelf</div>
    <div id="list" class="list"><div class="empty">Loading shelf...</div></div>
  </div>
</div>

<script>
(function() {
  var TOKEN = ${safe_token};
  var BASE = '/s/' + TOKEN;
  var dot = document.getElementById('dot');
  var conn = document.getElementById('conn');
  var pickBtn = document.getElementById('pick_btn');
  var fileInput = document.getElementById('file_input');
  var prog = document.getElementById('prog');
  var progFill = document.getElementById('prog_fill');
  var noteInput = document.getElementById('note_input');
  var noteBtn = document.getElementById('note_btn');
  var msg = document.getElementById('msg');
  var list = document.getElementById('list');

  function setMsg(text, cls) {
    msg.textContent = text;
    msg.className = 'msg' + (cls ? ' ' + cls : '');
  }

  function fmtSize(bytes) {
    if (!bytes || bytes < 1024) return (bytes || 0) + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }

  function renderItems(payload) {
    var items = Array.isArray(payload && payload.items) ? payload.items : [];
    var focusId = payload && payload.focus_item_id ? payload.focus_item_id : '';
    list.textContent = '';

    if (!items.length) {
      var empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Drag any file onto Ripple on your PC and it appears here instantly.';
      list.appendChild(empty);
      return;
    }

    var sorted = items.slice().sort(function(a, b) {
      if (a.id === focusId) return -1;
      if (b.id === focusId) return 1;
      return 0;
    });

    sorted.forEach(function(item) {
      var row = document.createElement('div');
      row.className = 'item' + (item.id === focusId ? ' is_focus' : '');

      var meta = document.createElement('div');
      meta.className = 'item_meta';

      var name = document.createElement('div');
      name.className = 'item_name';
      name.textContent = item.name || 'Untitled';

      var sub = document.createElement('div');
      sub.className = 'item_sub';
      var badge = item.source === 'phone' ? 'From Phone' : 'From PC';
      sub.textContent = item.kind === 'folder'
        ? badge + ' · Folder'
        : badge + ' · ' + fmtSize(item.size);

      meta.appendChild(name);
      meta.appendChild(sub);

      var actions = document.createElement('div');
      actions.className = 'item_actions';

      if (item.kind === 'link' && item.text) {
        var openA = document.createElement('a');
        openA.className = 'pill_btn';
        openA.href = item.text;
        openA.target = '_blank';
        openA.rel = 'noopener noreferrer';
        openA.textContent = 'Open';
        actions.appendChild(openA);
      }

      if ((item.kind === 'link' || item.kind === 'text') && item.text) {
        var copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.className = 'pill_btn';
        copyBtn.textContent = 'Copy';
        copyBtn.onclick = function() {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(item.text).then(function() {
              setMsg('Copied to phone clipboard', 'ok');
            });
          }
        };
        actions.appendChild(copyBtn);
      }

      if (item.kind === 'folder') {
        var tag = document.createElement('span');
        tag.className = 'pill_btn';
        tag.textContent = 'PC only';
        actions.appendChild(tag);
      } else {
        var dl = document.createElement('a');
        dl.className = 'pill_btn primary';
        dl.href = BASE + '/file/' + encodeURIComponent(item.id);
        dl.setAttribute('download', item.name || 'file');
        dl.textContent = 'Download';
        actions.appendChild(dl);
      }

      row.appendChild(meta);
      row.appendChild(actions);
      list.appendChild(row);
    });
  }

  function loadItems() {
    fetch(BASE + '/items', { cache: 'no-store' })
      .then(function(r) { return r.ok ? r.json() : null; })
      .then(function(data) { if (data) renderItems(data); })
      .catch(function() {});
  }

  function uploadOne(file, idx, total) {
    return new Promise(function(resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open('POST', BASE + '/upload');
      xhr.setRequestHeader('X-Filename', encodeURIComponent(file.name || 'photo.bin'));
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      xhr.upload.onprogress = function(ev) {
        if (ev.lengthComputable) {
          var pct = Math.round((ev.loaded / ev.total) * 100);
          progFill.style.width = pct + '%';
          setMsg('Sending ' + (idx + 1) + '/' + total + ' (' + pct + '%)...', '');
        }
      };
      xhr.onload = function() {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else reject(new Error('Upload failed (' + xhr.status + ')'));
      };
      xhr.onerror = function() { reject(new Error('Network error')); };
      xhr.send(file);
    });
  }

  pickBtn.onclick = function() { fileInput.click(); };

  fileInput.onchange = function() {
    var files = Array.prototype.slice.call(fileInput.files || []);
    if (!files.length) return;
    pickBtn.disabled = true;
    prog.classList.add('show');
    progFill.style.width = '0%';

    var chain = Promise.resolve();
    files.forEach(function(f, idx) {
      chain = chain.then(function() { return uploadOne(f, idx, files.length); });
    });

    chain.then(function() {
      setMsg('Sent ' + files.length + (files.length === 1 ? ' file' : ' files') + ' to your PC notch!', 'ok');
      loadItems();
    }).catch(function(err) {
      setMsg(err.message || 'Upload failed', 'err');
    }).finally(function() {
      pickBtn.disabled = false;
      fileInput.value = '';
      setTimeout(function() { prog.classList.remove('show'); }, 800);
    });
  };

  noteBtn.onclick = function() {
    var val = (noteInput.value || '').trim();
    if (!val) return;
    noteBtn.disabled = true;
    fetch(BASE + '/text', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: val })
    }).then(function(r) {
      if (!r.ok) throw new Error('Failed to send note');
      noteInput.value = '';
      setMsg('Sent to PC notch!', 'ok');
      loadItems();
    }).catch(function(err) {
      setMsg(err.message || 'Failed to send note', 'err');
    }).finally(function() {
      noteBtn.disabled = false;
    });
  };

  loadItems();

  if (typeof EventSource !== 'undefined') {
    var es = new EventSource(BASE + '/events');
    es.onopen = function() {
      dot.classList.remove('off');
      conn.textContent = 'Connected';
    };
    es.addEventListener('shelf', function(ev) {
      try { renderItems(JSON.parse(ev.data)); } catch (_) {}
    });
    es.onerror = function() {
      dot.classList.add('off');
      conn.textContent = 'Reconnecting...';
    };
  }
})();
</script>
</body>
</html>`;
}

export function create_beam_svc({
  shelf_svc,
  on_state = null,
  on_incoming = null,
  get_interfaces = () => os.networkInterfaces(),
  qr_to_svg = (text) =>
    QRCode.toString(text, {
      type: 'svg',
      margin: 1,
      width: 180,
      color: { dark: '#09090b', light: '#ffffff' },
    }),
  max_upload_bytes = 512 * 1024 * 1024,
} = {}) {
  let server = null;
  let port = 0;
  let token = '';
  let interfaces = [];
  let selected_ip = '';
  let focus_item_id = '';
  let qr_data_url = '';
  let last_error = '';
  let heartbeat_timer = null;
  const sse_clients = new Set();

  function build_url() {
    if (!server || !port || !token || !selected_ip) return '';
    return `http://${selected_ip}:${port}/s/${token}`;
  }

  function get_state() {
    const active = Boolean(server && port && token);
    return {
      active,
      url: active ? build_url() : '',
      port: active ? port : 0,
      selected_ip: active ? selected_ip : '',
      interfaces: interfaces.map((iface) => ({
        name: iface.name,
        address: iface.address,
        virtual: iface.virtual,
      })),
      focus_item_id: active ? focus_item_id : '',
      qr_data_url: active ? qr_data_url : '',
      connected_clients: sse_clients.size,
      error: last_error,
    };
  }

  function emit_state() {
    on_state?.(get_state());
  }

  async function refresh_qr() {
    const url = build_url();
    if (!url) {
      qr_data_url = '';
      return;
    }
    try {
      const svg = await qr_to_svg(url);
      qr_data_url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    } catch {
      qr_data_url = '';
    }
  }

  function build_shelf_payload() {
    return JSON.stringify({
      focus_item_id,
      items: shelf_svc?.get_items?.() ?? [],
    });
  }

  function notify_shelf_changed() {
    if (!server || sse_clients.size === 0) return;
    const frame = `event: shelf\ndata: ${build_shelf_payload()}\n\n`;
    for (const res of sse_clients) {
      try {
        res.write(frame);
      } catch {
        sse_clients.delete(res);
      }
    }
  }

  function send_json(res, status, obj) {
    const body = JSON.stringify(obj);
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': Buffer.byteLength(body),
    });
    res.end(body);
  }

  function handle_file_download(res, id) {
    const item = shelf_svc?.get_internal_item?.(id);
    if (!item) {
      send_json(res, 404, { error: 'Item not found' });
      return;
    }
    if (item.kind === 'folder') {
      send_json(res, 400, { error: 'Folders cannot be streamed directly' });
      return;
    }

    fs.stat(item.file_path, (err, stat) => {
      if (err || !stat.isFile()) {
        send_json(res, 404, { error: 'File unavailable' });
        return;
      }

      const fallback = ascii_fallback_name(item.name);
      const encoded = encodeURIComponent(item.name);
      res.writeHead(200, {
        'Content-Type': item.mime || 'application/octet-stream',
        'Content-Length': stat.size,
        'Cache-Control': 'no-store',
        'Content-Disposition': `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`,
      });

      const stream = fs.createReadStream(item.file_path);
      stream.on('error', () => {
        if (!res.headersSent) {
          send_json(res, 500, { error: 'Read failed' });
        } else {
          res.destroy();
        }
      });
      stream.pipe(res);
    });
  }

  function handle_upload(req, res) {
    if (!shelf_svc) {
      send_json(res, 503, { error: 'Shelf unavailable' });
      return;
    }

    const raw_header = String(req.headers['x-filename'] || 'upload.bin');
    let decoded_name = raw_header;
    try {
      decoded_name = decodeURIComponent(raw_header);
    } catch {
      decoded_name = raw_header;
    }

    const safe_name = sanitize_filename(decoded_name, 'bin');
    const mime = String(
      req.headers['content-type'] || 'application/octet-stream',
    )
      .split(';')[0]
      .trim();

    const shelf_dir = shelf_svc.get_shelf_dir();
    const staged_path = path.join(
      shelf_dir,
      `phone_${crypto.randomBytes(6).toString('hex')}_${safe_name}`,
    );

    const out = fs.createWriteStream(staged_path);
    let received = 0;
    let failed = false;

    function abort_upload(status, message) {
      if (failed) return;
      failed = true;
      out.destroy();
      fs.promises.unlink(staged_path).catch(() => {});
      if (!res.headersSent) {
        send_json(res, status, { error: message });
      }
    }

    req.on('data', (chunk) => {
      if (failed) return;
      received += chunk.length;
      if (received > max_upload_bytes) {
        abort_upload(413, 'Upload exceeds limit');
        req.resume();
        return;
      }
      if (!out.write(chunk)) {
        req.pause();
        out.once('drain', () => {
          if (!failed) req.resume();
        });
      }
    });

    req.on('aborted', () => {
      abort_upload(499, 'Upload aborted');
    });

    req.on('error', () => {
      abort_upload(400, 'Upload stream error');
    });

    out.on('error', () => {
      abort_upload(500, 'Disk write failed');
    });

    req.on('end', () => {
      if (failed) return;
      if (received === 0) {
        abort_upload(400, 'Empty upload');
        return;
      }
      out.end();
    });

    out.on('finish', async () => {
      if (failed) return;
      try {
        const reg = await shelf_svc.register_staged_file({
          file_path: staged_path,
          name: safe_name,
          mime,
          source: 'phone',
        });
        if (!reg.ok) {
          fs.promises.unlink(staged_path).catch(() => {});
          send_json(res, 500, { error: reg.error || 'Failed to stage file' });
          return;
        }
        on_incoming?.(reg.item);
        notify_shelf_changed();
        send_json(res, 201, { ok: true, item: reg.item });
      } catch {
        fs.promises.unlink(staged_path).catch(() => {});
        send_json(res, 500, { error: 'Failed to save upload' });
      }
    });
  }

  function handle_text_upload(req, res) {
    if (!shelf_svc) {
      send_json(res, 503, { error: 'Shelf unavailable' });
      return;
    }

    const chunks = [];
    let bytes = 0;
    const max_text_bytes = 64 * 1024;

    req.on('data', (chunk) => {
      bytes += chunk.length;
      if (bytes <= max_text_bytes) {
        chunks.push(chunk);
      }
    });

    req.on('end', async () => {
      if (bytes > max_text_bytes) {
        send_json(res, 413, { error: 'Text payload too large' });
        return;
      }
      let text = '';
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        text = typeof body?.text === 'string' ? body.text : '';
      } catch {
        send_json(res, 400, { error: 'Invalid JSON body' });
        return;
      }

      const added = await shelf_svc.add_text(text, { source: 'phone' });
      if (!added.ok) {
        send_json(res, 400, { error: added.error || 'Empty text' });
        return;
      }
      on_incoming?.(added.item);
      notify_shelf_changed();
      send_json(res, 201, { ok: true, item: added.item });
    });
  }

  function handle_request(req, res) {
    let pathname = '/';
    try {
      pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname;
    } catch {
      send_json(res, 400, { error: 'Bad URL' });
      return;
    }

    const parts = pathname.split('/').filter(Boolean);
    if (parts.length < 2 || parts[0] !== 's') {
      send_json(res, 404, { error: 'Not found' });
      return;
    }

    if (!tokens_equal(parts[1], token)) {
      send_json(res, 403, { error: 'Invalid session token' });
      return;
    }

    const sub = parts[2] || '';

    if (req.method === 'GET' && !sub) {
      const html = render_mobile_html(token);
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Length': Buffer.byteLength(html),
      });
      res.end(html);
      return;
    }

    if (req.method === 'GET' && sub === 'items') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      });
      res.end(build_shelf_payload());
      return;
    }

    if (req.method === 'GET' && sub === 'events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-store',
        Connection: 'keep-alive',
      });
      res.write(`event: shelf\ndata: ${build_shelf_payload()}\n\n`);
      sse_clients.add(res);
      emit_state();

      req.on('close', () => {
        sse_clients.delete(res);
        emit_state();
      });
      return;
    }

    if (req.method === 'GET' && sub === 'file' && parts[3]) {
      let id = parts[3];
      try {
        id = decodeURIComponent(parts[3]);
      } catch {
        id = parts[3];
      }
      handle_file_download(res, id);
      return;
    }

    if (req.method === 'POST' && sub === 'upload') {
      handle_upload(req, res);
      return;
    }

    if (req.method === 'POST' && sub === 'text') {
      handle_text_upload(req, res);
      return;
    }

    send_json(res, 404, { error: 'Route not found' });
  }

  async function start({ focus_item_id: next_focus = '', host_ip = '' } = {}) {
    last_error = '';
    interfaces = rank_lan_interfaces(get_interfaces());

    if (host_ip && interfaces.some((i) => i.address === host_ip)) {
      selected_ip = host_ip;
    } else if (
      !selected_ip ||
      !interfaces.some((i) => i.address === selected_ip)
    ) {
      selected_ip = interfaces[0]?.address || '127.0.0.1';
    }

    if (interfaces.length === 0) {
      last_error = 'No Wi-Fi or LAN adapter detected (using localhost)';
    }

    if (typeof next_focus === 'string' && next_focus) {
      focus_item_id = next_focus;
    }

    if (server) {
      await refresh_qr();
      emit_state();
      notify_shelf_changed();
      return get_state();
    }

    token = crypto.randomBytes(12).toString('hex');
    const srv = http.createServer(handle_request);

    await new Promise((resolve, reject) => {
      srv.once('error', reject);
      srv.listen(0, '0.0.0.0', () => {
        srv.removeListener('error', reject);
        resolve();
      });
    });

    server = srv;
    const addr = srv.address();
    port = typeof addr === 'object' && addr ? addr.port : 0;

    heartbeat_timer = setInterval(() => {
      for (const res of sse_clients) {
        try {
          res.write(': ping\n\n');
        } catch {
          sse_clients.delete(res);
        }
      }
    }, 20000);

    await refresh_qr();
    emit_state();
    return get_state();
  }

  async function select_ip(address) {
    if (!server) return get_state();
    interfaces = rank_lan_interfaces(get_interfaces());
    if (
      typeof address === 'string' &&
      interfaces.some((i) => i.address === address)
    ) {
      selected_ip = address;
      await refresh_qr();
      emit_state();
    }
    return get_state();
  }

  async function stop() {
    clearInterval(heartbeat_timer);
    heartbeat_timer = null;

    for (const res of sse_clients) {
      try {
        res.end();
      } catch {
        // Socket already closed.
      }
    }
    sse_clients.clear();

    const srv = server;
    server = null;
    port = 0;
    token = '';
    focus_item_id = '';
    qr_data_url = '';
    last_error = '';

    if (srv) {
      await new Promise((resolve) => {
        srv.close(() => resolve());
        srv.closeAllConnections?.();
      });
    }

    emit_state();
    return get_state();
  }

  function dispose() {
    stop().catch(() => {});
  }

  return {
    get_state,
    start,
    stop,
    select_ip,
    notify_shelf_changed,
    dispose,
  };
}

const max_virtual_bytes = 25 * 1024 * 1024;

export function format_bytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function extract_drop_text(data_transfer) {
  if (!data_transfer || typeof data_transfer.getData !== 'function') return '';
  const uri_list = String(data_transfer.getData('text/uri-list') || '');
  const first_uri = uri_list
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line && !line.startsWith('#'));

  if (first_uri) return first_uri;
  return String(data_transfer.getData('text/plain') || '').trim();
}

function bytes_to_base64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function read_file_base64(file) {
  if (typeof file?.arrayBuffer === 'function') {
    const ab = await file.arrayBuffer();
    return bytes_to_base64(new Uint8Array(ab));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const str = typeof reader.result === 'string' ? reader.result : '';
      const idx = str.indexOf(',');
      resolve(idx !== -1 ? str.slice(idx + 1) : str);
    };
    reader.onerror = () => reject(new Error('Failed to read virtual file'));
    reader.readAsDataURL(file);
  });
}

export async function ingest_data_transfer(
  data_transfer,
  ripple_api = window.ripple,
) {
  if (!data_transfer || !ripple_api) {
    return { ok: false, first_id: '', count: 0, error: 'Drop unavailable' };
  }

  const files = Array.from(data_transfer.files || []);
  const local_paths = [];
  const virtual_files = [];

  for (const file of files) {
    const resolved = ripple_api.get_path_for_file?.(file) || '';
    if (resolved) {
      local_paths.push(resolved);
    } else {
      virtual_files.push(file);
    }
  }

  let first_id = '';
  let count = 0;
  let last_error = '';

  if (
    local_paths.length > 0 &&
    typeof ripple_api.add_shelf_files === 'function'
  ) {
    const res = await ripple_api.add_shelf_files(local_paths);
    if (res?.ok && Array.isArray(res.added) && res.added.length > 0) {
      first_id = res.added[0].id || '';
      count += res.added.length;
    }
  }

  for (const file of virtual_files) {
    if (typeof ripple_api.add_shelf_buffer !== 'function') break;
    if (Number.isFinite(file.size) && file.size > max_virtual_bytes) {
      last_error = 'Virtual drop exceeds 25 MB limit';
      continue;
    }
    try {
      const base64 = await read_file_base64(file);
      if (!base64) continue;
      const res = await ripple_api.add_shelf_buffer({
        name: file.name || 'drop.bin',
        mime: file.type || 'application/octet-stream',
        base64,
      });
      if (res?.ok && res.item) {
        if (!first_id) first_id = res.item.id || '';
        count += 1;
      } else if (res?.error) {
        last_error = res.error;
      }
    } catch {
      last_error = 'Failed to read dropped item';
    }
  }

  if (count > 0) {
    return { ok: true, first_id, count, error: '' };
  }

  const text = extract_drop_text(data_transfer);
  if (text && typeof ripple_api.add_shelf_text === 'function') {
    const res = await ripple_api.add_shelf_text(text);
    if (res?.ok && res.item) {
      return { ok: true, first_id: res.item.id || '', count: 1, error: '' };
    }
    return {
      ok: false,
      first_id: '',
      count: 0,
      error: res?.error || 'Could not stage text',
    };
  }

  return {
    ok: false,
    first_id: '',
    count: 0,
    error: last_error || 'Unsupported drop item',
  };
}

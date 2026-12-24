const dict_api_base = 'https://api.dictionaryapi.dev/api/v2/entries/en/';
const wiki_summary_base = 'https://en.wikipedia.org/api/rest_v1/page/summary/';
const wiki_search_base =
  'https://en.wikipedia.org/w/api.php?action=opensearch&limit=1&namespace=0&format=json&search=';

const hex_color_re = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const url_re = /^https?:\/\/[^\s]+$/i;
const math_re = /^[\d\s.+\-*/()%^]+$/;
const single_word_re = /^[a-z][a-z'-]{0,36}$/i;
const code_ident_re =
  /^(?:[a-z_$][\w$]*(?:[.:/->]+[\w$()]+)+|[a-z]+(?:[A-Z][\w$]*)+|[a-zA-Z_$][\w$]*_[\w$]+|[a-zA-Z_$][\w$]*\(\))$/;
const unit_re =
  /^(-?\d+(?:\.\d+)?)\s*(km|mi|miles?|m|ft|feet|foot|cm|in|inch(?:es)?|kg|lbs?|pounds?|g|oz|°?\s*c|°?\s*f|kb|mb|gb|tb)$/i;
const unix_ts_re = /^(1[5-9]\d{8}|2\d{9}|1[5-9]\d{11}|2\d{12})$/;

export function normalize_lookup_term(raw) {
  if (typeof raw !== 'string') return '';
  const collapsed = raw.replace(/\s+/g, ' ').trim();
  if (!collapsed) return '';
  if (hex_color_re.test(collapsed) || url_re.test(collapsed)) {
    return collapsed.slice(0, 200);
  }
  const clipped = collapsed.slice(0, 400);
  if (clipped.length <= 48 && !clipped.includes(' ')) {
    const stripped = clipped.replace(
      /^[\s"'`“”‘’([{<.,;:!?]+|[\s"'`“”‘’)\]}>.,;:!?]+$/g,
      '',
    );
    return stripped || clipped;
  }
  return clipped;
}

function split_code_tokens(symbol) {
  return symbol
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-.:/()]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function fmt_num(v, digits = 2) {
  if (!Number.isFinite(v)) return '0';
  return Number(v.toFixed(digits)).toLocaleString('en-US');
}

function parse_hex_color(hex) {
  let raw = hex.slice(1);
  if (raw.length === 3) {
    raw = raw
      .split('')
      .map((c) => c + c)
      .join('');
  }
  const num = Number.parseInt(raw, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;

  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
  }

  const luma = 0.2126 * rn + 0.7152 * gn + 0.0722 * bn;
  return {
    hex: `#${raw.toUpperCase()}`,
    rgb: `rgb(${r}, ${g}, ${b})`,
    hsl: `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`,
    contrast_note:
      luma > 0.55
        ? 'Light tone — pairs best with dark text'
        : 'Dark tone — pairs best with white text',
  };
}

function resolve_unit_entry(term) {
  const m = term.match(unit_re);
  if (!m) return null;
  const val = Number(m[1]);
  if (!Number.isFinite(val)) return null;
  const raw_unit = m[2].toLowerCase().replace(/\s+/g, '');

  let primary = '';
  let rows = [];
  let label = 'Convert';

  if (raw_unit === 'km') {
    primary = `${fmt_num(val * 0.621371)} mi`;
    rows = [
      { pos: 'mi', definitions: [`${fmt_num(val * 0.621371, 3)} miles`] },
      { pos: 'm', definitions: [`${fmt_num(val * 1000, 0)} meters`] },
    ];
    label = 'Distance';
  } else if (raw_unit === 'mi' || raw_unit.startsWith('mile')) {
    primary = `${fmt_num(val * 1.609344)} km`;
    rows = [
      { pos: 'km', definitions: [`${fmt_num(val * 1.609344, 3)} kilometers`] },
      { pos: 'm', definitions: [`${fmt_num(val * 1609.344, 0)} meters`] },
    ];
    label = 'Distance';
  } else if (raw_unit === 'm') {
    primary = `${fmt_num(val * 3.28084)} ft`;
    rows = [
      { pos: 'ft', definitions: [`${fmt_num(val * 3.28084)} feet`] },
      { pos: 'cm', definitions: [`${fmt_num(val * 100, 1)} centimeters`] },
    ];
    label = 'Length';
  } else if (raw_unit === 'ft' || raw_unit === 'feet' || raw_unit === 'foot') {
    primary = `${fmt_num(val * 30.48)} cm`;
    rows = [
      { pos: 'm', definitions: [`${fmt_num(val * 0.3048, 3)} meters`] },
      { pos: 'in', definitions: [`${fmt_num(val * 12, 1)} inches`] },
    ];
    label = 'Length';
  } else if (raw_unit === 'cm') {
    primary = `${fmt_num(val / 2.54)} in`;
    rows = [
      { pos: 'in', definitions: [`${fmt_num(val / 2.54)} inches`] },
      { pos: 'ft', definitions: [`${fmt_num(val / 30.48, 3)} feet`] },
    ];
    label = 'Length';
  } else if (raw_unit === 'in' || raw_unit.startsWith('inch')) {
    primary = `${fmt_num(val * 2.54)} cm`;
    rows = [
      { pos: 'cm', definitions: [`${fmt_num(val * 2.54)} centimeters`] },
      { pos: 'mm', definitions: [`${fmt_num(val * 25.4, 1)} millimeters`] },
    ];
    label = 'Length';
  } else if (raw_unit === 'kg') {
    primary = `${fmt_num(val * 2.20462)} lb`;
    rows = [
      { pos: 'lb', definitions: [`${fmt_num(val * 2.20462)} pounds`] },
      { pos: 'g', definitions: [`${fmt_num(val * 1000, 0)} grams`] },
    ];
    label = 'Weight';
  } else if (raw_unit.startsWith('lb') || raw_unit.startsWith('pound')) {
    primary = `${fmt_num(val * 0.453592)} kg`;
    rows = [
      { pos: 'kg', definitions: [`${fmt_num(val * 0.453592)} kilograms`] },
      { pos: 'oz', definitions: [`${fmt_num(val * 16, 1)} ounces`] },
    ];
    label = 'Weight';
  } else if (raw_unit === 'g') {
    primary = `${fmt_num(val * 0.035274)} oz`;
    rows = [
      { pos: 'oz', definitions: [`${fmt_num(val * 0.035274, 3)} ounces`] },
      { pos: 'kg', definitions: [`${fmt_num(val / 1000, 4)} kilograms`] },
    ];
    label = 'Weight';
  } else if (raw_unit === 'oz') {
    primary = `${fmt_num(val * 28.3495)} g`;
    rows = [
      { pos: 'g', definitions: [`${fmt_num(val * 28.3495)} grams`] },
      { pos: 'lb', definitions: [`${fmt_num(val / 16, 3)} pounds`] },
    ];
    label = 'Weight';
  } else if (raw_unit === 'c' || raw_unit === '°c') {
    const f = (val * 9) / 5 + 32;
    const k = val + 273.15;
    primary = `${fmt_num(f, 1)} °F`;
    rows = [
      { pos: '°F', definitions: [`${fmt_num(f, 2)} Fahrenheit`] },
      { pos: 'K', definitions: [`${fmt_num(k, 2)} Kelvin`] },
    ];
    label = 'Temp';
  } else if (raw_unit === 'f' || raw_unit === '°f') {
    const c = ((val - 32) * 5) / 9;
    const k = c + 273.15;
    primary = `${fmt_num(c, 1)} °C`;
    rows = [
      { pos: '°C', definitions: [`${fmt_num(c, 2)} Celsius`] },
      { pos: 'K', definitions: [`${fmt_num(k, 2)} Kelvin`] },
    ];
    label = 'Temp';
  } else if (['kb', 'mb', 'gb', 'tb'].includes(raw_unit)) {
    const mult = { kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4 }[
      raw_unit
    ];
    const bytes = val * mult;
    primary =
      raw_unit === 'mb'
        ? `${fmt_num(bytes / 1024 ** 3, 3)} GB`
        : raw_unit === 'gb'
          ? `${fmt_num(bytes / 1024 ** 2, 0)} MB`
          : raw_unit === 'tb'
            ? `${fmt_num(bytes / 1024 ** 3, 0)} GB`
            : `${fmt_num(bytes / 1024 ** 2, 3)} MB`;
    rows = [
      { pos: 'MB', definitions: [`${fmt_num(bytes / 1024 ** 2, 2)} MiB`] },
      { pos: 'GB', definitions: [`${fmt_num(bytes / 1024 ** 3, 4)} GiB`] },
    ];
    label = 'Data';
  }

  if (!primary) return null;

  return {
    term,
    kind: 'unit',
    badge: label,
    phonetic: `= ${primary}`,
    audio_url: '',
    part_of_speech: label.toLowerCase(),
    short_def: `${term} equals ${primary}`,
    meanings: rows,
    synonyms: [],
    antonyms: [],
    examples: [],
    context_title: 'Instant Conversion',
    context_summary: rows.map((r) => `${r.definitions[0]}`).join(' · '),
    context_url: '',
    source_label: 'Instant Offline',
    ready: true,
  };
}

function resolve_timestamp_entry(term) {
  if (!unix_ts_re.test(term)) return null;
  const ms = term.length === 13 ? Number(term) : Number(term) * 1000;
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return null;

  const local_str = date.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'medium',
  });
  const iso_str = date.toISOString();

  return {
    term,
    kind: 'timestamp',
    badge: 'Unix Time',
    phonetic: term.length === 13 ? 'milliseconds' : 'seconds',
    audio_url: '',
    part_of_speech: 'epoch',
    short_def: local_str,
    meanings: [
      { pos: 'Local', definitions: [local_str] },
      { pos: 'UTC', definitions: [iso_str] },
    ],
    synonyms: [],
    antonyms: [],
    examples: [],
    context_title: 'Decoded Timestamp',
    context_summary: `Local: ${local_str} · UTC: ${iso_str}`,
    context_url: '',
    source_label: 'Instant Offline',
    ready: true,
  };
}

export function eval_safe_math(expr) {
  if (typeof expr !== 'string') return null;
  const trimmed = expr.trim();
  if (!trimmed || !math_re.test(trimmed) || !/[+\-*/^%]/.test(trimmed)) {
    return null;
  }

  const tokens = [];
  let i = 0;
  while (i < trimmed.length) {
    const ch = trimmed[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/\d|\./.test(ch)) {
      let num_str = '';
      while (i < trimmed.length && /[\d.]/.test(trimmed[i])) {
        num_str += trimmed[i];
        i += 1;
      }
      const val = Number(num_str);
      if (!Number.isFinite(val)) return null;
      tokens.push({ type: 'num', val });
      continue;
    }
    if ('+-*/%^()'.includes(ch)) {
      tokens.push({ type: 'op', val: ch });
      i += 1;
      continue;
    }
    return null;
  }

  if (tokens.length < 3) return null;
  let pos = 0;

  function peek() {
    return tokens[pos] || null;
  }

  function parse_expr() {
    let left = parse_term();
    while (
      peek()?.type === 'op' &&
      (peek().val === '+' || peek().val === '-')
    ) {
      const op = tokens[pos++].val;
      const right = parse_term();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parse_term() {
    let left = parse_power();
    while (
      peek()?.type === 'op' &&
      (peek().val === '*' || peek().val === '/' || peek().val === '%')
    ) {
      const op = tokens[pos++].val;
      const right = parse_power();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) return Number.NaN;
        left /= right;
      } else {
        if (right === 0) return Number.NaN;
        left %= right;
      }
    }
    return left;
  }

  function parse_power() {
    const base = parse_unary();
    if (peek()?.type === 'op' && peek().val === '^') {
      pos += 1;
      return Math.pow(base, parse_power());
    }
    return base;
  }

  function parse_unary() {
    if (peek()?.type === 'op' && peek().val === '+') {
      pos += 1;
      return parse_unary();
    }
    if (peek()?.type === 'op' && peek().val === '-') {
      pos += 1;
      return -parse_unary();
    }
    return parse_primary();
  }

  function parse_primary() {
    const tok = peek();
    if (!tok) return Number.NaN;
    if (tok.type === 'num') {
      pos += 1;
      return tok.val;
    }
    if (tok.type === 'op' && tok.val === '(') {
      pos += 1;
      const val = parse_expr();
      if (peek()?.type !== 'op' || peek().val !== ')') return Number.NaN;
      pos += 1;
      return val;
    }
    return Number.NaN;
  }

  const out = parse_expr();
  if (pos !== tokens.length || !Number.isFinite(out)) return null;
  return Number.isInteger(out) ? String(out) : String(Number(out.toFixed(6)));
}

function resolve_selection_entry(term) {
  const words = term.split(/\s+/).filter(Boolean);
  if (words.length <= 6 && term.length <= 64) return null;

  return {
    term,
    kind: 'selection',
    badge: 'Selection',
    phonetic: `${words.length} words · ${term.length} chars`,
    audio_url: '',
    part_of_speech: 'text',
    short_def: term,
    meanings: [
      {
        pos: 'Stats',
        definitions: [`${words.length} words, ${term.length} characters`],
      },
    ],
    synonyms: [],
    antonyms: [],
    examples: [],
    context_title: 'Selected Text',
    context_summary: term,
    context_url: '',
    source_label: 'Ripple Lookup',
    ready: true,
  };
}

function resolve_offline_entry(term) {
  if (hex_color_re.test(term)) {
    const c = parse_hex_color(term);
    return {
      term: c.hex,
      kind: 'color',
      badge: 'Color',
      phonetic: c.rgb,
      audio_url: '',
      part_of_speech: 'hex',
      short_def: `${c.rgb} · ${c.hsl}`,
      color_hex: c.hex,
      meanings: [
        { pos: 'RGB', definitions: [c.rgb] },
        { pos: 'HSL', definitions: [c.hsl] },
      ],
      synonyms: [],
      antonyms: [],
      examples: [c.contrast_note],
      context_title: 'CSS Color Token',
      context_summary: `${c.hex} converts to ${c.rgb} and ${c.hsl}. ${c.contrast_note}.`,
      context_url: '',
      source_label: 'Instant Offline',
      ready: true,
    };
  }

  if (url_re.test(term)) {
    try {
      const parsed = new URL(term);
      const path_str =
        parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '';
      return {
        term: parsed.hostname,
        kind: 'url',
        badge: 'Link',
        phonetic: parsed.protocol.replace(':', '').toUpperCase(),
        audio_url: '',
        part_of_speech: 'url',
        short_def: `${parsed.origin}${path_str}`,
        meanings: [{ pos: 'Destination', definitions: [term] }],
        synonyms: [],
        antonyms: [],
        examples: [],
        context_title: parsed.hostname,
        context_summary: `Direct web link targeting ${parsed.hostname}${path_str || '/'}.`,
        context_url: term,
        source_label: 'Instant Offline',
        ready: true,
      };
    } catch {
      return null;
    }
  }

  const unit = resolve_unit_entry(term);
  if (unit) return unit;

  const ts = resolve_timestamp_entry(term);
  if (ts) return ts;

  const math_val = eval_safe_math(term);
  if (math_val !== null) {
    return {
      term,
      kind: 'math',
      badge: 'Calc',
      phonetic: `= ${math_val}`,
      audio_url: '',
      part_of_speech: 'result',
      short_def: `Equals ${math_val}`,
      meanings: [{ pos: 'Evaluated', definitions: [`${term} = ${math_val}`] }],
      synonyms: [],
      antonyms: [],
      examples: [],
      context_title: 'Expression Result',
      context_summary: `Evaluated locally in zero milliseconds: ${term} = ${math_val}.`,
      context_url: '',
      source_label: 'Instant Offline',
      ready: true,
    };
  }

  return resolve_selection_entry(term);
}

async function fetch_json(fetch_fn, url, timeout_ms = 2600) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout_ms);
  try {
    const res = await fetch_fn(url, {
      signal: ctrl.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'RippleDesktop/1.3 (Windows)',
      },
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function parse_dictionary_payload(data, fallback_term) {
  if (!Array.isArray(data) || data.length === 0) return null;
  const first = data[0];
  if (!first || typeof first !== 'object') return null;

  let phonetic =
    typeof first.phonetic === 'string' ? first.phonetic.trim() : '';
  let audio_url = '';
  if (Array.isArray(first.phonetics)) {
    for (const p of first.phonetics) {
      if (!phonetic && typeof p?.text === 'string' && p.text.trim()) {
        phonetic = p.text.trim();
      }
      if (!audio_url && typeof p?.audio === 'string' && p.audio.trim()) {
        audio_url = p.audio.trim();
      }
    }
  }

  const meanings = [];
  const syn_set = new Set();
  const ant_set = new Set();
  const examples = [];

  for (const entry of data.slice(0, 2)) {
    if (!Array.isArray(entry?.meanings)) continue;
    for (const m of entry.meanings) {
      const pos = typeof m?.partOfSpeech === 'string' ? m.partOfSpeech : '';
      const defs = [];
      if (Array.isArray(m?.synonyms)) {
        for (const s of m.synonyms) {
          if (typeof s === 'string' && s.trim()) syn_set.add(s.trim());
        }
      }
      if (Array.isArray(m?.antonyms)) {
        for (const a of m.antonyms) {
          if (typeof a === 'string' && a.trim()) ant_set.add(a.trim());
        }
      }
      if (Array.isArray(m?.definitions)) {
        for (const d of m.definitions.slice(0, 3)) {
          if (typeof d?.definition === 'string' && d.definition.trim()) {
            defs.push(d.definition.trim());
          }
          if (
            examples.length < 3 &&
            typeof d?.example === 'string' &&
            d.example.trim()
          ) {
            examples.push(d.example.trim());
          }
          if (Array.isArray(d?.synonyms)) {
            for (const s of d.synonyms) {
              if (typeof s === 'string' && s.trim()) syn_set.add(s.trim());
            }
          }
          if (Array.isArray(d?.antonyms)) {
            for (const a of d.antonyms) {
              if (typeof a === 'string' && a.trim()) ant_set.add(a.trim());
            }
          }
        }
      }
      if (defs.length > 0 && meanings.length < 3) {
        meanings.push({ pos, definitions: defs });
      }
    }
  }

  if (meanings.length === 0) return null;

  return {
    term:
      typeof first.word === 'string' && first.word ? first.word : fallback_term,
    phonetic,
    audio_url,
    part_of_speech: meanings[0].pos,
    short_def: meanings[0].definitions[0],
    meanings,
    synonyms: Array.from(syn_set).slice(0, 8),
    antonyms: Array.from(ant_set).slice(0, 6),
    examples,
  };
}

async function fetch_wikipedia_context(fetch_fn, term) {
  const direct = await fetch_json(
    fetch_fn,
    `${wiki_summary_base}${encodeURIComponent(term)}`,
  );
  if (
    direct &&
    direct.type !== 'https://mediawiki.org/wiki/HyperSwitch/errors/not_found' &&
    direct.extract
  ) {
    return {
      title: direct.title || term,
      description: direct.description || '',
      summary: direct.extract.trim(),
      url: direct.content_urls?.desktop?.page || '',
    };
  }

  const search = await fetch_json(
    fetch_fn,
    `${wiki_search_base}${encodeURIComponent(term)}`,
  );
  const top_title = Array.isArray(search?.[1]) ? search[1][0] : '';
  if (!top_title) return null;

  const matched = await fetch_json(
    fetch_fn,
    `${wiki_summary_base}${encodeURIComponent(top_title)}`,
  );
  if (!matched?.extract) return null;

  return {
    title: matched.title || top_title,
    description: matched.description || '',
    summary: matched.extract.trim(),
    url: matched.content_urls?.desktop?.page || '',
  };
}

export function create_lookup_data_svc({ fetch_fn = fetch } = {}) {
  const cache = new Map();
  const max_cache = 64;

  function set_cache(key, val) {
    if (cache.size >= max_cache) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(key, val);
  }

  async function resolve(raw_text) {
    const term = normalize_lookup_term(raw_text);
    if (!term) return null;

    const cache_key = term.toLowerCase();
    if (cache.has(cache_key)) {
      return cache.get(cache_key);
    }

    const offline = resolve_offline_entry(term);
    if (offline) {
      set_cache(cache_key, offline);
      return offline;
    }

    const is_single = single_word_re.test(term);
    const [dict_raw, wiki] = await Promise.all([
      is_single
        ? fetch_json(
            fetch_fn,
            `${dict_api_base}${encodeURIComponent(term.toLowerCase())}`,
          )
        : Promise.resolve(null),
      fetch_wikipedia_context(fetch_fn, term),
    ]);

    const dict = parse_dictionary_payload(dict_raw, term);

    if (dict) {
      const result = {
        term: dict.term,
        kind: 'word',
        badge: dict.part_of_speech || 'Word',
        phonetic: dict.phonetic,
        audio_url: dict.audio_url,
        part_of_speech: dict.part_of_speech,
        short_def: dict.short_def,
        meanings: dict.meanings,
        synonyms: dict.synonyms,
        antonyms: dict.antonyms,
        examples: dict.examples,
        context_title: wiki?.title || '',
        context_summary: wiki?.summary || '',
        context_url: wiki?.url || '',
        source_label: wiki ? 'Dictionary · Wikipedia' : 'Dictionary',
        ready: true,
      };
      set_cache(cache_key, result);
      return result;
    }

    if (wiki) {
      const first_sentence =
        wiki.summary.split(/(?<=[.!?])\s+/)[0] || wiki.summary.slice(0, 160);
      const result = {
        term: wiki.title || term,
        kind: 'concept',
        badge: 'Concept',
        phonetic: wiki.description || '',
        audio_url: '',
        part_of_speech: wiki.description || 'topic',
        short_def: first_sentence,
        meanings: wiki.description
          ? [{ pos: 'Topic', definitions: [wiki.description] }]
          : [],
        synonyms: [],
        antonyms: [],
        examples: [],
        context_title: wiki.title,
        context_summary: wiki.summary,
        context_url: wiki.url,
        source_label: 'Wikipedia',
        ready: true,
      };
      set_cache(cache_key, result);
      return result;
    }

    if (code_ident_re.test(term)) {
      const tokens = split_code_tokens(term);
      return {
        term,
        kind: 'code',
        badge: 'Code',
        phonetic: 'identifier',
        audio_url: '',
        part_of_speech: 'symbol',
        short_def:
          tokens.length > 1
            ? `Code symbol (${tokens.join(' · ')})`
            : 'Code identifier — deepen to ask Gemini.',
        meanings:
          tokens.length > 1
            ? [{ pos: 'Tokens', definitions: [tokens.join(' · ')] }]
            : [],
        synonyms: tokens.length > 1 ? tokens.slice(0, 6) : [],
        antonyms: [],
        examples: [],
        context_title: 'Code Symbol',
        context_summary: `Send "${term}" to Ripple Gemini for documentation, usage patterns, or debugging help.`,
        context_url: '',
        source_label: 'Ripple Lookup',
        ready: true,
      };
    }

    return {
      term,
      kind: 'fallback',
      badge: 'Text',
      phonetic: '',
      audio_url: '',
      part_of_speech: '',
      short_def:
        'No dictionary or encyclopedia entry found — expand to ask Gemini.',
      meanings: [],
      synonyms: [],
      antonyms: [],
      examples: [],
      context_title: term,
      context_summary: `Send "${term}" directly to Ripple Gemini for a tailored explanation.`,
      context_url: '',
      source_label: 'Ripple Lookup',
      ready: true,
    };
  }

  return { resolve };
}

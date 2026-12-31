import type { ReactNode } from 'react';

function render_inline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[var(--text-primary)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded bg-[var(--bg-secondary)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-primary)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

export function MarkdownBody({ source }: { source: string }) {
  const lines = source.split('\n');
  const nodes: ReactNode[] = [];
  let list_buf: string[] = [];

  const flush_list = (key_prefix: number) => {
    if (list_buf.length === 0) return;
    nodes.push(
      <ul
        key={`ul-${key_prefix}`}
        className="my-3 list-disc space-y-1.5 pl-5 text-sm text-[var(--text-secondary)]"
      >
        {list_buf.map((item, i) => (
          <li key={i} className="leading-relaxed">
            {render_inline(item)}
          </li>
        ))}
      </ul>,
    );
    list_buf = [];
  };

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line) {
      flush_list(idx);
      return;
    }

    if (line.startsWith('- ') || line.startsWith('* ')) {
      list_buf.push(line.slice(2));
      return;
    }

    flush_list(idx);

    if (line.startsWith('### ')) {
      nodes.push(
        <h4
          key={idx}
          className="mt-5 mb-2 text-sm font-semibold text-[var(--text-primary)]"
        >
          {render_inline(line.slice(4))}
        </h4>,
      );
    } else if (line.startsWith('## ')) {
      nodes.push(
        <h3
          key={idx}
          className="mt-6 mb-2 text-base font-semibold text-[var(--text-primary)]"
        >
          {render_inline(line.slice(3))}
        </h3>,
      );
    } else {
      nodes.push(
        <p
          key={idx}
          className="my-2 text-sm leading-relaxed text-[var(--text-secondary)]"
        >
          {render_inline(line)}
        </p>,
      );
    }
  });

  flush_list(lines.length);
  return <div>{nodes}</div>;
}

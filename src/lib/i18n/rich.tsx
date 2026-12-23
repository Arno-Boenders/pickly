import { Fragment, type ReactNode } from "react";

/**
 * A dictionary string with markup in it, as React: `<b>…</b>` and other tags
 * are rendered by `tags` (so links keep their own element and styles), and
 * `{name}` placeholders are filled from `values` first. Works in Server and
 * Client Components alike.
 *
 *   rich(d.unsubscribeBody, { b: (text) => <strong>{text}</strong> }, { email })
 */
export function rich(
  template: string,
  tags: Record<string, (children: ReactNode) => ReactNode>,
  values: Record<string, ReactNode> = {},
): ReactNode {
  const parts: ReactNode[] = [];
  const re = /<(\w+)>([\s\S]*?)<\/\1>/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(template))) {
    parts.push(fill(template.slice(last, match.index), values));
    const render = tags[match[1]];
    const inner = fill(match[2], values);
    parts.push(render ? render(inner) : inner);
    last = match.index + match[0].length;
  }
  parts.push(fill(template.slice(last), values));
  return parts.map((part, i) => <Fragment key={i}>{part}</Fragment>);
}

/** `{name}` placeholders, keeping values that are elements. */
function fill(text: string, values: Record<string, ReactNode>): ReactNode {
  const pieces = text.split(/\{(\w+)\}/);
  if (pieces.length === 1) return text;
  return pieces.map((piece, i) => (i % 2 === 1 ? <Fragment key={i}>{values[piece] ?? `{${piece}}`}</Fragment> : piece));
}

import type { CSSProperties } from "react";

/** Milliseconds per character. */
const STEP = 48;

/**
 * Types itself out with a caret, then underlines `mark` (the end of `text`).
 * CSS only: every character is in the HTML and takes its space from the
 * start, so nothing shifts, and screen readers get the plain text.
 */
export function TypedText({ text, mark = "" }: { text: string; mark?: string }) {
  const chars = Array.from(text);
  const markFrom = mark && text.endsWith(mark) ? chars.length - Array.from(mark).length : chars.length;
  const char = (c: string, i: number) => (
    <span
      key={i}
      className="typed-char"
      data-last={i === chars.length - 1 || undefined}
      style={{ "--i": i } as CSSProperties}
    >
      {c}
    </span>
  );

  return (
    <span style={{ "--typed-step": `${STEP}ms`, "--typed-total": `${chars.length * STEP}ms` } as CSSProperties}>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {chars.slice(0, markFrom).map((c, i) => char(c, i))}
        {markFrom < chars.length && (
          <span className="typed-mark">{chars.slice(markFrom).map((c, i) => char(c, markFrom + i))}</span>
        )}
      </span>
    </span>
  );
}

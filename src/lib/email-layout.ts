/** The design tokens from globals.css (light theme), as hex: email clients
 * don't understand oklch(), and most ignore stylesheets, so every style is
 * inline. */
export const c = {
  background: "#f2f8f8",
  surface: "#ffffff",
  foreground: "#072428",
  muted: "#e5efef",
  mutedForeground: "#476064",
  border: "#d6e3e3",
  primary: "#007b74",
  primaryForeground: "#f8fdfc",
  highlight: "#f67c62",
  highlightForeground: "#37120d",
  highlightInk: "#c13f29",
};

export const font = `'Funnel Sans', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif`;
export const headingFont = `'Funnel Display', ${font}`;

/**
 * The page every Pickly email shares: the logo, then `content` (table rows),
 * then a small print `footer` under a rule. `preheader` is the line inbox
 * lists show next to the subject; it stays hidden in the email itself.
 */
export function emailLayout({
  preheader,
  content,
  footer,
  lang = "en",
}: {
  preheader?: string;
  content: string;
  footer: string;
  lang?: string;
}) {
  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <link href="https://fonts.googleapis.com/css2?family=Funnel+Display:wght@600;700&family=Funnel+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
</head>
<body style="margin: 0; padding: 0; background: ${c.background}">${
    preheader
      ? `
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0">${escapeHtml(preheader)}</div>`
      : ""
  }
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: ${c.background}; font-family: ${font}; color: ${c.foreground}">
    <tr><td align="center" style="padding: 32px 16px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 520px">

        <tr><td style="padding: 0 0 24px">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td valign="middle">${logoMark()}</td>
            <td valign="middle" style="padding-left: 8px; font-family: ${headingFont}; font-size: 20px; font-weight: 600; letter-spacing: -0.03em; color: ${c.foreground}">Pickly</td>
          </tr></table>
        </td></tr>
${content}
        <tr><td style="border-top: 1px solid ${c.border}; padding: 16px 0 0; font-size: 12px; line-height: 1.5; color: ${c.mutedForeground}">
          ${footer}
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/** The primary button from components/ui/button.tsx. */
export function emailButton(href: string, label: string) {
  return `<a href="${escapeHtml(href)}" style="display: inline-block; background: ${c.primary}; color: ${c.primaryForeground}; padding: 11px 18px; border-radius: 9px; font-size: 14px; font-weight: 600; text-decoration: none">${escapeHtml(label)}</a>`;
}

/** The logo from components/logo.tsx, rebuilt from divs: Gmail strips SVG. */
function logoMark() {
  const bar = (width: number, color: string, opacity = 1) =>
    `<div style="width: ${width}px; height: 3px; margin: 0 0 2px; border-radius: 2px; background: ${color}; opacity: ${opacity}; font-size: 0; line-height: 0">&nbsp;</div>`;
  return `<div style="width: 28px; height: 28px; border-radius: 8px; background: ${c.primary}; box-sizing: border-box; padding: 7px 0 0 7px">${bar(
    14,
    c.highlight,
  )}${bar(10.5, c.primaryForeground)}${bar(7, c.primaryForeground, 0.6)}</div>`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const KNOWN: [RegExp, string][] = [
  [/claude[\s_-]?code/i, "Claude Code"],
  [/claude|anthropic/i, "Claude"],
  [/chatgpt|openai/i, "ChatGPT"],
  [/cursor/i, "Cursor"],
  [/copilot|vscode|visual studio code/i, "VS Code"],
  [/gemini/i, "Gemini"],
  [/windsurf|codeium/i, "Windsurf"],
  [/perplexity/i, "Perplexity"],
  [/mistral/i, "Mistral"],
];

/**
 * Which assistant is calling, for /stats, from the name it gives when
 * connecting or else its User-Agent. Both are self-reported and anyone can
 * send anything, so an unknown one is cut down to its first word.
 */
export function assistantName(clientName: unknown, userAgent: string | null): string {
  const reported = [typeof clientName === "string" ? clientName : "", userAgent ?? ""];
  for (const text of reported) {
    const known = KNOWN.find(([pattern]) => pattern.test(text));
    if (known) return known[1];
  }
  for (const text of reported) {
    const word = text.trim().match(/^[\w.-]{1,30}/)?.[0];
    if (word) return word;
  }
  return "Unknown";
}

import "server-only";

/**
 * The poll card: an MCP App (https://modelcontextprotocol.io/extensions/apps)
 * that hosts such as Claude and ChatGPT draw in the chat after create_poll or
 * get_results, instead of only a link. It reads the tool's structuredContent
 * (see pollSnapshot in tools.ts), shows the question and standings, and has
 * two actions: Vote (opens the poll) and Refresh (calls get_results again).
 *
 * The SDK's browser client is vendored in public/mcp-app (served with CORS
 * from public/_headers), so the only origin the sandbox needs is ours.
 */

export const POLL_CARD_URI = "ui://pickly/poll-card";
export const MCP_APP_MIME_TYPE = "text/html;profile=mcp-app";
const SDK_PATH = "/mcp-app/ext-apps-1.7.5.js";

/** The resource as resources/read returns it. */
export function pollCardResource(origin: string) {
  return {
    uri: POLL_CARD_URI,
    mimeType: MCP_APP_MIME_TYPE,
    text: pollCardHtml(origin),
    _meta: { ui: { csp: { resourceDomains: [origin] }, prefersBorder: true } },
  };
}

/** As resources/list names it. */
export const pollCardListing = {
  uri: POLL_CARD_URI,
  name: "Pickly poll card",
  description: "Shows a Pickly poll's question, standings and a Vote button in the chat.",
  mimeType: MCP_APP_MIME_TYPE,
};

function pollCardHtml(origin: string): string {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark"><title>Pickly poll</title>
<style>
  :root {
    --accent: #007b74; --accent-text: #ffffff; --bar: #007b74;
    --bg: var(--color-background-primary, #ffffff);
    --track: var(--color-background-secondary, #f2f4f3);
    --text: var(--color-text-primary, #141413);
    --muted: var(--color-text-tertiary, #6b6f6d);
    --line: var(--color-border-tertiary, rgba(0, 0, 0, 0.12));
    --radius: var(--border-radius-lg, 10px);
  }
  @media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --accent: #3cb8ad; --accent-text: #0d1f1e; --bar: #3cb8ad; --bg: var(--color-background-primary, #262624); --track: var(--color-background-secondary, #1f1f1d); --text: var(--color-text-primary, #faf9f5); --muted: var(--color-text-tertiary, #9c9a92); --line: var(--color-border-tertiary, rgba(255, 255, 255, 0.15)); } }
  :root[data-theme="dark"] { --accent: #3cb8ad; --accent-text: #0d1f1e; --bar: #3cb8ad; --bg: var(--color-background-primary, #262624); --track: var(--color-background-secondary, #1f1f1d); --text: var(--color-text-primary, #faf9f5); --muted: var(--color-text-tertiary, #9c9a92); --line: var(--color-border-tertiary, rgba(255, 255, 255, 0.15)); }
  * { box-sizing: border-box; }
  html, body { margin: 0; background: transparent; }
  body { font-family: var(--font-sans, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif); color: var(--text); font-size: var(--font-text-sm-size, 14px); line-height: 1.4; }
  .card { padding: 16px; }
  .brand { display: flex; align-items: center; gap: 6px; color: var(--muted); font-size: var(--font-text-xs-size, 12px); font-weight: 500; }
  .brand svg { width: 16px; height: 16px; flex: none; }
  h1 { margin: 6px 0 12px; font-size: var(--font-heading-md-size, 16px); font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
  ol { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  li .row { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; }
  li .name { overflow-wrap: anywhere; }
  li.lead .name { font-weight: 600; }
  li .stat { color: var(--muted); font-size: var(--font-text-xs-size, 12px); white-space: nowrap; }
  .track { margin-top: 4px; height: 6px; border-radius: 999px; background: var(--track); overflow: hidden; }
  .fill { height: 100%; border-radius: 999px; background: var(--bar); opacity: 0.55; }
  li.lead .fill { opacity: 1; }
  .more, .meta { color: var(--muted); font-size: var(--font-text-xs-size, 12px); }
  .more { margin-top: 8px; }
  .meta { margin: 14px 0 0; }
  .actions { display: flex; gap: 8px; margin-top: 14px; flex-wrap: wrap; }
  button { font: inherit; font-weight: 600; min-height: 44px; padding: 0 16px; border-radius: var(--radius); cursor: pointer; flex: 1 1 140px; }
  .primary { background: var(--accent); color: var(--accent-text); border: 0; }
  .secondary { background: transparent; color: var(--text); border: 1px solid var(--line); }
  button:disabled { opacity: 0.6; cursor: default; }
  button[hidden] { display: none; }
  button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .skeleton { border-radius: 6px; background: var(--track); color: transparent; }
  .error { color: var(--color-text-danger, #a73d39); margin: 8px 0 0; }
</style></head>
<body>
<main class="card" aria-live="polite">
  <div class="brand"><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#007b74"/><rect x="8" y="8.5" width="16" height="4" rx="2" fill="#f67c62"/><rect x="8" y="14" width="12" height="4" rx="2" fill="#f8fdfc"/><rect x="8" y="19.5" width="8" height="4" rx="2" fill="#f8fdfc" opacity="0.6"/></svg><span>Pickly poll</span></div>
  <h1 id="question" class="skeleton">Loading the poll…</h1>
  <ol id="options"><li><div class="row"><span class="skeleton">Option one</span></div><div class="track"></div></li><li><div class="row"><span class="skeleton">Option two</span></div><div class="track"></div></li></ol>
  <div id="more" class="more" hidden></div>
  <p id="meta" class="meta"></p>
  <p id="error" class="error" hidden></p>
  <div class="actions">
    <button id="vote" class="primary" type="button" disabled>Vote</button>
    <button id="refresh" class="secondary" type="button" disabled>Refresh results</button>
  </div>
</main>
<script type="module">
  import { App, applyDocumentTheme, applyHostFonts, applyHostStyleVariables } from "${origin}${SDK_PATH}";
  const $ = (id) => document.getElementById(id);
  const SHOWN = 5;
  let poll = null;

  const app = new App({ name: "Pickly poll card", version: "1.0.0" });

  function applyContext(ctx) {
    if (!ctx) return;
    if (ctx.theme) applyDocumentTheme(ctx.theme);
    if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
    if (ctx.styles?.css?.fonts) applyHostFonts(ctx.styles.css.fonts);
  }

  function closesText(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    } catch { return ""; }
  }

  function render(result) {
    const data = result?.structuredContent;
    if (result?.isError || !data?.standings) {
      $("error").textContent = result?.content?.[0]?.text ?? "Couldn't load this poll.";
      $("error").hidden = false;
      $("refresh").disabled = !poll;
      return;
    }
    poll = data;
    $("error").hidden = true;
    $("question").textContent = data.question;
    $("question").classList.remove("skeleton");
    const anyVotes = data.votes > 0;
    $("options").replaceChildren(...data.standings.slice(0, SHOWN).map((s) => {
      const li = document.createElement("li");
      if (anyVotes && s.rank === 1 && s.share > 0) li.className = "lead";
      const row = document.createElement("div"); row.className = "row";
      const name = document.createElement("span"); name.className = "name"; name.textContent = s.option;
      const stat = document.createElement("span"); stat.className = "stat"; stat.textContent = anyVotes ? s.stat : "";
      row.append(name, stat);
      const track = document.createElement("div"); track.className = "track";
      const fill = document.createElement("div"); fill.className = "fill";
      fill.style.width = Math.round(Math.max(0, Math.min(1, s.share)) * 100) + "%";
      track.append(fill);
      li.append(row, track);
      return li;
    }));
    const extra = data.standings.length - SHOWN;
    $("more").hidden = extra <= 0;
    $("more").textContent = extra > 0 ? "+" + extra + " more option" + (extra === 1 ? "" : "s") : "";
    const votes = data.votes === 0 ? "No votes yet" : data.votes === 1 ? "1 vote" : data.votes + " votes";
    const when = closesText(data.closesAt);
    $("meta").textContent = data.closed ? "Voting closed · " + votes : votes + (when ? " · closes " + when : "");
    $("vote").textContent = data.closed ? "See results" : "Vote";
    $("vote").disabled = false;
    // A closed poll's standings are final.
    $("refresh").hidden = data.closed;
    $("refresh").disabled = false;
  }

  $("vote").addEventListener("click", () => {
    if (poll) app.openLink({ url: poll.closed ? poll.resultsUrl : poll.voteUrl }).catch(() => {});
  });
  $("refresh").addEventListener("click", async () => {
    if (!poll) return;
    $("refresh").disabled = true;
    try {
      render(await app.callServerTool({ name: "get_results", arguments: { poll: poll.pollId } }));
    } catch {
      $("error").textContent = "Couldn't refresh the results. Try again in a moment.";
      $("error").hidden = false;
      $("refresh").disabled = false;
    }
  });

  // Handlers go before connect() so the first notifications aren't missed.
  app.ontoolresult = render;
  app.onhostcontextchanged = applyContext;
  await app.connect();
  applyContext(app.getHostContext());
</script>
</body></html>`;
}

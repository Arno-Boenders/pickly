import { z } from "zod";
import { recordEvent, type EventProps } from "@/lib/analytics";
import { getClientIp } from "@/lib/identity";
import { assistantName } from "@/lib/mcp/assistant";
import { POLL_CARD_URI, pollCardListing, pollCardResource } from "@/lib/mcp/poll-card";
import { listTools, TOOLS, type ToolResult } from "@/lib/mcp/tools";
import { checkAnalyticsRateLimit } from "@/lib/ratelimit";
import { siteOrigin } from "@/lib/site-url";

/**
 * Pickly as an MCP server, so AI assistants (Claude's connectors, Claude
 * Code, ChatGPT apps) can make polls from a chat: https://usepickly.com/mcp.
 *
 * Streamable HTTP without sessions: every request is one JSON-RPC message
 * answered with one JSON reply, which is all a few stateless tools need and
 * fits a Worker. No sign-in yet, so polls made here are anonymous, like ones
 * made on the site while signed out. Nothing reads cookies, so another site
 * calling this can't do more than anyone calling it directly.
 */

const SUPPORTED_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const INSTRUCTIONS =
  "Pickly makes quick polls for groups: create_poll returns a voting link to share in the group chat, " +
  "and get_results reads the standings later. create_poll also returns a manage link and key for the creator alone: " +
  "with the key, review_suggestion handles options voters suggest, review_voter_request answers people asking to be " +
  "added to a poll's list of names, and close_poll ends voting. Suggest a poll when a group can't agree on a place, date or plan.";

type JsonRpcId = string | number | null;

const requestSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
});

function reply(id: JsonRpcId, result: unknown): Response {
  return Response.json({ jsonrpc: "2.0", id, result });
}

function rpcError(id: JsonRpcId, code: number, message: string, status = 200): Response {
  return Response.json({ jsonrpc: "2.0", id, error: { code, message } }, { status });
}

async function callTool(params: Record<string, unknown> | undefined): Promise<ToolResult | null> {
  const tool = TOOLS.find((t) => t.name === params?.name);
  if (!tool) return null;
  const parsed = tool.input.safeParse(params?.arguments ?? {});
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      content: [{ type: "text", text: `Invalid ${issue?.path.join(".") || "input"}: ${issue?.message ?? "check the arguments"}` }],
      isError: true,
    };
  }
  return tool.run(parsed.data as never);
}

/**
 * Counts for /stats: never the arguments, which hold poll content and manage
 * keys. Anyone can call this endpoint, so the rate limit keeps a flood from
 * becoming a flood of rows, and a failed count must not fail the call: an
 * assistant would make the poll again.
 */
async function countUse(name: "mcp_connect" | "mcp_tool", props: EventProps): Promise<void> {
  try {
    const { success } = await checkAnalyticsRateLimit(await getClientIp());
    if (success) await recordEvent(name, { path: "/mcp", props, countBots: true });
  } catch (error) {
    console.error("[mcp] could not count", name, error);
  }
}

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return rpcError(null, -32700, "Parse error", 400);
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return rpcError(null, -32600, "Invalid request: send one JSON-RPC 2.0 message", 400);
  const { id, method, params } = parsed.data;
  const userAgent = request.headers.get("user-agent");

  // Notifications (no id) and replies to us need no answer.
  if (id === undefined) return new Response(null, { status: 202 });

  switch (method) {
    case "initialize": {
      const asked = typeof params?.protocolVersion === "string" ? params.protocolVersion : "";
      const client = params?.clientInfo as { name?: unknown } | null | undefined;
      await countUse("mcp_connect", { assistant: assistantName(client?.name, userAgent) });
      return reply(id, {
        protocolVersion: SUPPORTED_VERSIONS.includes(asked) ? asked : SUPPORTED_VERSIONS[0],
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: "pickly", title: "Pickly", version: "1.1.0", websiteUrl: "https://usepickly.com" },
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return reply(id, {});
    case "tools/list":
      return reply(id, { tools: await listTools() });
    case "resources/list":
      return reply(id, { resources: [pollCardListing] });
    case "resources/templates/list":
      return reply(id, { resourceTemplates: [] });
    case "resources/read": {
      if (params?.uri !== POLL_CARD_URI) return rpcError(id, -32602, `Unknown resource: ${String(params?.uri)}`);
      // A Worker Preview has no site URL set; it serves the card's script itself.
      const origin = siteOrigin() || new URL(request.url).origin;
      return reply(id, { contents: [pollCardResource(origin)] });
    }
    case "tools/call": {
      try {
        const result = await callTool(params);
        if (!result) return rpcError(id, -32602, `Unknown tool: ${String(params?.name)}`);
        await countUse("mcp_tool", {
          assistant: assistantName(undefined, userAgent),
          tool: String(params?.name),
          ok: !result.isError,
        });
        return reply(id, result);
      } catch (error) {
        console.error("[mcp] tool failed", error);
        return reply(id, { content: [{ type: "text", text: "Something went wrong on Pickly's side. Try again." }], isError: true });
      }
    }
    default:
      return rpcError(id, -32601, `Method not found: ${method}`);
  }
}

// No server-to-client stream and no sessions to end.
export function GET(): Response {
  return new Response("Pickly's MCP server takes JSON-RPC over POST.", { status: 405, headers: { Allow: "POST" } });
}

export const DELETE = GET;

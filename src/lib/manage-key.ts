import "server-only";

/**
 * Manage keys stand in for the `pickly_created` cookie on polls made through
 * the MCP server, where there's no browser to hold one. Whoever has the key
 * may act as the poll's creator: review suggestions and close it from the
 * chat, or confirm the manage link once to do everything else in a browser.
 * Only the SHA-256 of a key is stored.
 */

/** 24 random bytes, base64url: 32 characters. */
export function newManageKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function hashManageKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Whether `key` manages this poll. Polls without one never match, and
 * neither do polls claimed into an account: from then on the account
 * manages them, so a key that was shared or leaked stops working.
 */
export async function manageKeyMatches(
  poll: { manage_key_hash: string | null; owner_id: string | null },
  key: string | undefined,
): Promise<boolean> {
  if (!poll.manage_key_hash || poll.owner_id || !key) return false;
  return (await hashManageKey(key.trim())) === poll.manage_key_hash;
}

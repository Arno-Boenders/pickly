import "server-only";

/**
 * Checks a Cloudflare Turnstile token (https://developers.cloudflare.com/turnstile/)
 * from a form. With neither key set (local dev, tests) every token passes;
 * the honeypot and rate limit still apply. A site key without its secret is
 * a misconfiguration, so then nothing passes.
 */
export async function verifyTurnstile(token: string | undefined, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) {
      console.error("[turnstile] site key set but TURNSTILE_SECRET_KEY missing: refusing");
      return false;
    }
    console.warn("[turnstile] no Turnstile keys set: form not checked for bots");
    return true;
  }
  if (!token) return false;

  try {
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(10_000),
    });
    const result = (await response.json()) as { success?: boolean };
    return result.success === true;
  } catch (error) {
    console.error("[turnstile] check failed", error);
    return false;
  }
}

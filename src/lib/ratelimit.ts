import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/** Env values pasted into a hosting dashboard often arrive wrapped in the
 * quotes from a .env file; dotenv strips those locally but Vercel doesn't. */
function envValue(name: string): string | undefined {
  const raw = process.env[name]?.trim().replace(/^["']|["']$/g, "");
  return raw ? raw : undefined;
}

function createRedis(): Redis | null {
  const url = envValue("UPSTASH_REDIS_REST_URL");
  const token = envValue("UPSTASH_REDIS_REST_TOKEN");
  if (!url || !token) return null;
  try {
    return new Redis({ url, token });
  } catch (error) {
    // Rate limiting is a safety net, not a dependency: a misconfigured Redis
    // must not take poll creation and voting down with it.
    console.error("Rate limiting disabled: invalid Upstash configuration.", error);
    return null;
  }
}

const redis = createRedis();

const pollCreateLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(5, "10 m"),
      prefix: "gdm:ratelimit:create-poll",
    })
  : null;

const voteLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(20, "1 m"),
      prefix: "gdm:ratelimit:vote",
    })
  : null;

const uploadLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(40, "10 m"),
      prefix: "gdm:ratelimit:upload",
    })
  : null;

// Autocomplete fires a request per keystroke (debounced), so this is per
// minute and generous; it exists to keep one client from hammering Photon.
const placeSearchLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(60, "1 m"),
      prefix: "gdm:ratelimit:place-search",
    })
  : null;

// Overpass is a volunteer-run service that asks for light, sequential use;
// one query per map pan is plenty for a person filling in a form.
const nearbySearchLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(15, "1 m"),
      prefix: "gdm:ratelimit:place-nearby",
    })
  : null;

// Suggesting an option is a considered act, not a stream of them, and every
// one lands on a stranger's poll — so this is the tightest limit here. Voters
// behind one office or mobile IP share it, hence 10 rather than 3.
const suggestionLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "10 m"),
      prefix: "gdm:ratelimit:suggest-option",
    })
  : null;

// Invites and reminders mail people who never signed up, so a creator gets a
// daily budget of them across all their polls (counted per email).
const inviteEmailLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(150, "1 d"),
      prefix: "gdm:ratelimit:invite-email",
    })
  : null;

// Reports go to a person's inbox, so a handful per connection is plenty.
const reportLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(5, "10 m"),
      prefix: "gdm:ratelimit:report-poll",
    })
  : null;

// The contact form lands in a person's inbox too.
const contactLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(3, "1 h"),
      prefix: "gdm:ratelimit:contact",
    })
  : null;

// Guesses at one poll's password, per connection. Enough for typos, too few
// to work through a word list.
const pollPasswordLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "10 m"),
      prefix: "gdm:ratelimit:poll-password",
    })
  : null;

// Page views and clicks from the browser. Far more than a person makes; it
// only stops one client from filling the analytics table.
const analyticsLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(120, "1 m"),
      prefix: "gdm:ratelimit:analytics",
    })
  : null;

// Polls made by AI assistants over MCP. Claude's own connectors call from
// Anthropic's servers, so many people share one address: roomier than the
// create form's, until signing in (phase 2) lets it count per person.
const mcpPollCreateLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(30, "10 m"),
      prefix: "gdm:ratelimit:mcp-create-poll",
    })
  : null;

// Auth actions: a budget per connection for all of them; sending email
// (sign-up, reset) also has one per address; failed sign-ins count per
// connection and address together, so nobody can lock someone else out by
// typing their address.
const authIpLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(20, "10 m"),
      prefix: "gdm:ratelimit:auth-ip",
    })
  : null;

const authEmailLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(5, "1 h"),
      prefix: "gdm:ratelimit:auth-email",
    })
  : null;

const signInLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "10 m"),
      prefix: "gdm:ratelimit:sign-in",
    })
  : null;

// Results emails go to whatever address a creator or voter typed in.
const resultsEmailLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, "1 d"),
      prefix: "gdm:ratelimit:results-email",
    })
  : null;

// Failed sign-ins per account from anywhere: bounds guessing spread over
// many connections. Only failures count, and a success clears it, so the
// owner who knows the password isn't blocked by it before it trips; once it
// has, a password reset (its own budget) still gets them in.
const signInFailureLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(50, "1 h"),
      prefix: "gdm:ratelimit:sign-in-failures",
    })
  : null;

// "Confirm this address" emails, per address: a few a day is plenty for
// someone who really wants their results.
const resultsConfirmLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(3, "1 d"),
      prefix: "gdm:ratelimit:results-confirm",
    })
  : null;

// "Remove my address" emails, per address.
const forgetEmailLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(3, "1 d"),
      prefix: "gdm:ratelimit:forget-email",
    })
  : null;

export type RateLimitResult = { success: boolean };

/** The key for a client address. One IPv6 connection usually has a whole
 * /64 to pick addresses from, so those count as one client. An IPv4 address
 * written as IPv6 (::ffff:1.2.3.4) is its IPv4 address; anything that
 * doesn't parse is keyed as given rather than lumped in with others. */
export function subnet(ip: string): string {
  const address = ip.trim().toLowerCase().split("%")[0];
  if (!address.includes(":")) return address;
  const mapped = /^(?:0{0,4}:){0,5}:?ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(address);
  if (mapped) return mapped[1];
  const halves = address.split("::");
  if (halves.length > 2) return address;
  const front = halves[0] ? halves[0].split(":") : [];
  const back = halves[1] ? halves[1].split(":") : [];
  const groups =
    halves.length === 2 ? [...front, ...Array<string>(Math.max(0, 8 - front.length - back.length)).fill("0"), ...back] : front;
  if (groups.length !== 8 || !groups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return address;
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":") + "::/64";
}

/** No-op (always allows) when Upstash env vars aren't configured, so local
 * dev works without a Redis instance. */
export async function checkPollCreateRateLimit(ip: string): Promise<RateLimitResult> {
  return check(pollCreateLimiter, subnet(ip));
}

export async function checkMcpPollCreateRateLimit(ip: string): Promise<RateLimitResult> {
  return check(mcpPollCreateLimiter, subnet(ip));
}

export async function checkVoteRateLimit(ip: string): Promise<RateLimitResult> {
  return check(voteLimiter, subnet(ip));
}

export async function checkUploadRateLimit(ip: string): Promise<RateLimitResult> {
  return check(uploadLimiter, subnet(ip));
}

export async function checkPlaceSearchRateLimit(ip: string): Promise<RateLimitResult> {
  return check(placeSearchLimiter, subnet(ip));
}

export async function checkNearbySearchRateLimit(ip: string): Promise<RateLimitResult> {
  return check(nearbySearchLimiter, subnet(ip));
}

export async function checkSuggestionRateLimit(ip: string): Promise<RateLimitResult> {
  return check(suggestionLimiter, subnet(ip));
}

/** `emails` is how many invite or reminder emails are about to go out. */
export async function checkInviteEmailRateLimit(userId: string, emails: number): Promise<RateLimitResult> {
  return check(inviteEmailLimiter, userId, emails);
}

export async function checkReportRateLimit(ip: string): Promise<RateLimitResult> {
  return check(reportLimiter, subnet(ip));
}

export async function checkPollPasswordRateLimit(ip: string, pollId: string): Promise<RateLimitResult> {
  return check(pollPasswordLimiter, `${subnet(ip)}:${pollId}`);
}

export async function checkContactRateLimit(ip: string): Promise<RateLimitResult> {
  return check(contactLimiter, subnet(ip));
}

/** Every auth action: per connection. */
export async function checkAuthRateLimit(ip: string): Promise<RateLimitResult> {
  return check(authIpLimiter, subnet(ip));
}

/** Sign-up and reset requests mail `email`: per address, in a bucket of
 * their own for each `kind`, so sign-ups can't block a reset. */
export async function checkAuthEmailRateLimit(kind: "sign-up" | "reset", email: string): Promise<RateLimitResult> {
  return check(authEmailLimiter, `${kind}:${email.trim().toLowerCase()}`);
}

/** Password tries: per connection and address together, and refused once
 * the account has had too many failures from anywhere. */
export async function checkSignInRateLimit(ip: string, email: string): Promise<RateLimitResult> {
  const account = email.trim().toLowerCase();
  if (signInFailureLimiter) {
    try {
      const { remaining } = await signInFailureLimiter.getRemaining(account);
      if (remaining <= 0) return { success: false };
    } catch (error) {
      console.error("Rate limit check failed; allowing request.", error);
    }
  }
  return check(signInLimiter, `${subnet(ip)}:${account}`);
}

/** After a sign-in: a wrong password counts against the account, a right
 * one clears its count. */
export async function noteSignInResult(email: string, ok: boolean): Promise<void> {
  if (!signInFailureLimiter) return;
  const account = email.trim().toLowerCase();
  try {
    await (ok ? signInFailureLimiter.resetUsedTokens(account) : signInFailureLimiter.limit(account));
  } catch (error) {
    console.error("Rate limit update failed.", error);
  }
}

export async function checkForgetEmailRateLimit(email: string): Promise<RateLimitResult> {
  return check(forgetEmailLimiter, email.trim().toLowerCase());
}

export async function checkResultsConfirmRateLimit(email: string): Promise<RateLimitResult> {
  return check(resultsConfirmLimiter, email.trim().toLowerCase());
}

/** Per address, across every poll. */
export async function checkResultsEmailRateLimit(email: string): Promise<RateLimitResult> {
  return check(resultsEmailLimiter, email.trim().toLowerCase());
}

/** Fails closed instead: a dropped page view costs nothing. */
export async function checkAnalyticsRateLimit(ip: string): Promise<RateLimitResult> {
  return check(analyticsLimiter, subnet(ip), 1, false);
}

/** Fails open: if Redis is unreachable, let the request through rather than
 * blocking every voter because of an infrastructure hiccup. */
async function check(limiter: Ratelimit | null, ip: string, rate = 1, allowOnError = true): Promise<RateLimitResult> {
  if (!limiter) return { success: true };
  try {
    const { success } = await limiter.limit(ip, { rate });
    return { success };
  } catch (error) {
    console.error(`Rate limit check failed; ${allowOnError ? "allowing" : "refusing"} request.`, error);
    return { success: allowOnError };
  }
}

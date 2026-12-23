import { z } from "zod";
import { recordEvent } from "@/lib/analytics";
import { getClientIp } from "@/lib/identity";
import { checkAnalyticsRateLimit } from "@/lib/ratelimit";

// What the browser may report. Poll creation and votes are recorded on the
// server instead (src/app/actions), where they can't be faked or missed.
// Paths arrive normalised ("/p/:id/results"); anything else isn't ours.
const path = z.string().regex(/^\/[\w:/-]{0,80}$/);
const param = z.string().regex(/^[\w.-]{1,60}$/);

const eventSchema = z.discriminatedUnion("name", [
  z.object({
    name: z.literal("pageview"),
    path,
    referrer: z.string().max(500).optional(),
    props: z
      .strictObject({
        starter: param,
        utm_source: param,
        utm_campaign: param,
        ref: param,
        template: z.literal("own"),
      })
      .partial()
      .optional(),
  }),
  z.object({
    name: z.literal("click"),
    path,
    props: z.strictObject({
      target: z.string().min(1).max(80),
      kind: z.enum(["marked", "link", "external", "button"]),
    }),
  }),
  z.object({
    name: z.literal("map_shown"),
    path,
    props: z.strictObject({ map: z.enum(["picker", "poll"]) }),
  }),
]);

/** Takes page views, clicks and maps shown from src/components/analytics.tsx. */
export async function POST(request: Request) {
  // Only this site's own pages report here. Browsers send Sec-Fetch-Site on
  // every request, so a missing header is an old browser or a script.
  if (request.headers.get("sec-fetch-site") !== "same-origin") return new Response(null, { status: 403 });

  const { success } = await checkAnalyticsRateLimit(await getClientIp());
  if (!success) return new Response(null, { status: 429 });

  let body: unknown;
  try {
    // sendBeacon posts text/plain, so read it as text either way.
    body = JSON.parse(await request.text());
  } catch {
    return new Response(null, { status: 400 });
  }
  const parsed = eventSchema.safeParse(body);
  if (!parsed.success) return new Response(null, { status: 400 });

  const event = parsed.data;
  await recordEvent(event.name, {
    path: event.path,
    referrer: event.name === "pageview" ? event.referrer : undefined,
    props: event.props,
  });
  return new Response(null, { status: 204 });
}

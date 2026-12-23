import { isNotNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { options, pollTemplates } from "@/db/schema";
import { rejectUnlessCron } from "@/lib/cron-auth";
import { deleteUnreferencedImages, imageKeyFromUrl } from "@/lib/image-store";

/** Objects younger than this are left alone: someone may still be filling
 * in the create form that uploaded them. */
const GRACE_MS = 24 * 60 * 60 * 1000;

/**
 * Deletes stored images that no option or saved template references.
 * Uploads happen as soon as a picture is picked, so abandoned forms and
 * swapped pictures leave files behind. Runs daily from the Worker's cron.
 */
export async function GET(request: Request) {
  const rejection = rejectUnlessCron(request);
  if (rejection) return rejection;

  try {
    const db = getDb();
    const imageUrlOf = sql<string | null>`${options.metadata} ->> 'imageUrl'`;
    const [optionRows, templateRows] = await Promise.all([
      db.select({ url: imageUrlOf }).from(options).where(isNotNull(imageUrlOf)),
      db.select({ payload: pollTemplates.payload }).from(pollTemplates),
    ]);

    // Templates keep their pictures in `payload.options[].imageUrl`. Read the
    // raw payload rather than parsing it: a template an older schema no
    // longer accepts still shouldn't lose its images.
    const templateUrls = templateRows.flatMap(({ payload }) => {
      const list = (payload as { options?: unknown } | null)?.options;
      return Array.isArray(list) ? list.map((o) => (o as { imageUrl?: unknown } | null)?.imageUrl) : [];
    });

    const referenced = new Set<string>();
    for (const url of [...optionRows.map((r) => r.url), ...templateUrls]) {
      const key = imageKeyFromUrl(url);
      if (key) referenced.add(key);
    }

    const removed = await deleteUnreferencedImages(referenced, GRACE_MS);
    return Response.json({ ok: true, referenced: referenced.size, removed });
  } catch (error) {
    console.error("[cleanup-images] failed", error);
    return Response.json({ ok: false }, { status: 500 });
  }
}

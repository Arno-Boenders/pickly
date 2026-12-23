import { getClientIp } from "@/lib/identity";
import { IMAGE_TYPES, saveImage, sniffImageType, type ImageType } from "@/lib/image-store";
import { MAX_IMAGE_BYTES } from "@/lib/images";
import { moderateImage } from "@/lib/image-moderation";
import { checkUploadRateLimit } from "@/lib/ratelimit";

const fail = (error: string, status: number) => Response.json({ ok: false, error }, { status });

/**
 * Stores one option image, for anyone (rate-limited per visitor). The body is
 * the image itself, already shrunk to WebP in the browser; the server picks
 * the key, checks the bytes really are the declared image type, and has the
 * picture checked for unsafe content before keeping it.
 */
export async function POST(request: Request) {
  const { success } = await checkUploadRateLimit(await getClientIp());
  if (!success) return fail("Too many uploads from this connection. Try again shortly.", 429);

  const type = request.headers.get("content-type") as ImageType | null;
  if (!type || !IMAGE_TYPES.includes(type)) return fail("Unsupported image.", 415);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES) {
    return fail("Images must be under 2 MB", 413);
  }

  const bytes = await request.arrayBuffer();
  if (bytes.byteLength === 0) return fail("Unsupported image.", 400);
  if (bytes.byteLength > MAX_IMAGE_BYTES) return fail("Images must be under 2 MB", 413);
  if (sniffImageType(new Uint8Array(bytes, 0, Math.min(16, bytes.byteLength))) !== type) {
    return fail("Unsupported image.", 415);
  }

  const verdict = await moderateImage(bytes, type);
  if (verdict === "flagged") return fail("This image can't be used on Pickly.", 422);
  if (verdict === "unavailable") {
    return fail("Images can't be checked right now. Try again in a moment.", 503);
  }

  try {
    return Response.json({ ok: true, url: await saveImage(bytes, type) });
  } catch (error) {
    console.error("[uploads] save failed", error);
    return fail("Image uploads aren't available right now.", 503);
  }
}

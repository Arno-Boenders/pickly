import "server-only";
import { headers } from "next/headers";
import { nanoid } from "nanoid";
import { cloudflareEnv } from "@/lib/cloudflare";
import { canonicalOrigin, isPreview } from "@/lib/site-url";

export const IMAGE_TYPES = ["image/webp", "image/jpeg", "image/png"] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];

const EXTENSIONS: Record<ImageType, string> = { "image/webp": "webp", "image/jpeg": "jpeg", "image/png": "png" };

/** The server picks every key: 21 random characters and the type's extension. */
const KEY_PATTERN = /^[A-Za-z0-9_-]{21}\.(webp|jpeg|png)$/;

export function isImageKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}

/**
 * What the bytes actually are, from their signature, so a file claiming to
 * be an image can't be HTML or SVG served from our own origin.
 */
export function sniffImageType(bytes: Uint8Array): ImageType | null {
  const starts = (sig: number[], at = 0) => sig.every((b, i) => bytes[at + i] === b);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  // RIFF....WEBP
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

function bucket() {
  const uploads = cloudflareEnv()?.UPLOADS;
  if (!uploads) throw new Error("No UPLOADS binding: image storage only runs on the Worker");
  return uploads;
}

/** Stores an image under a fresh key and returns its public URL. */
export async function saveImage(bytes: ArrayBuffer, type: ImageType): Promise<string> {
  const key = `${nanoid(21)}.${EXTENSIONS[type]}`;
  await bucket().put(key, bytes, { httpMetadata: { contentType: type } });
  return `${await imageOrigin()}/i/${key}`;
}

async function imageOrigin(): Promise<string> {
  if (!isPreview) return canonicalOrigin();
  // A preview has no fixed URL (see next.config.ts): use the one it's served on.
  const host = (await headers()).get("host");
  return host ? `https://${host}` : canonicalOrigin();
}

/** The key behind one of our image URLs (any origin), or null for anything else. */
export function imageKeyFromUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  try {
    const match = new URL(url).pathname.match(/^\/i\/([^/]+)$/);
    return match && isImageKey(match[1]) ? match[1] : null;
  } catch {
    return null;
  }
}

/**
 * Whether every picture in these options was uploaded here, on this site's
 * own origin. Only uploads pass the content check, so a link to an image
 * hosted anywhere else is refused.
 */
export async function onlyOwnImages(
  options: readonly { kind: string; imageUrl?: string }[],
): Promise<boolean> {
  const origin = await imageOrigin();
  return options.every(({ imageUrl }) => {
    if (!imageUrl) return true;
    try {
      return new URL(imageUrl).origin === origin && imageKeyFromUrl(imageUrl) !== null;
    } catch {
      return false;
    }
  });
}

export async function readImage(key: string) {
  return isImageKey(key) ? bucket().get(key) : null;
}

/**
 * Deletes stored images that nothing references, once they're older than
 * `graceMs` (someone may still be filling in the form that uploaded them).
 */
export async function deleteUnreferencedImages(referenced: Set<string>, graceMs: number) {
  const store = bucket();
  const cutoff = Date.now() - graceMs;
  const orphans: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await store.list({ cursor, limit: 1000 });
    for (const object of page.objects) {
      if (object.uploaded.getTime() < cutoff && !referenced.has(object.key)) orphans.push(object.key);
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  // R2 deletes up to 1000 keys per call.
  for (let i = 0; i < orphans.length; i += 1000) {
    await store.delete(orphans.slice(i, i + 1000));
  }
  return orphans.length;
}

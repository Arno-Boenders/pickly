// Bindings from wrangler.jsonc that the adapter's CloudflareEnv doesn't know.
// Typed with just the methods the app uses, so the Workers types (which
// clash with the DOM ones) needn't be loaded.

import type { BufferedEvent } from "@/lib/analytics-event";

type R2ObjectLike = {
  key: string;
  size: number;
  uploaded: Date;
  httpMetadata?: { contentType?: string };
};

type AnalyticsBufferNamespace = {
  jurisdiction(jurisdiction: "eu"): AnalyticsBufferNamespace;
  idFromName(name: string): unknown;
  get(id: unknown): {
    record(event: BufferedEvent): Promise<void>;
    take(limit: number): Promise<{ lastSeq: number; events: BufferedEvent[] }>;
    ack(lastSeq: number): Promise<void>;
  };
};

declare global {
  interface CloudflareEnv {
    /** Hyperdrive in front of Neon; see src/db/index.ts. */
    HYPERDRIVE?: { connectionString: string };
    /** Option images (R2); see src/lib/image-store.ts. */
    UPLOADS?: {
      put(
        key: string,
        value: ArrayBuffer,
        options?: { httpMetadata?: { contentType?: string } },
      ): Promise<R2ObjectLike | null>;
      get(key: string): Promise<(R2ObjectLike & { body: ReadableStream; httpEtag: string }) | null>;
      delete(keys: string | string[]): Promise<void>;
      list(options?: { cursor?: string; limit?: number }): Promise<{
        objects: R2ObjectLike[];
        truncated: boolean;
        cursor?: string;
      }>;
    };
    /** Cloudflare Email Service (send_email); see src/lib/email.ts. */
    EMAIL?: {
      send(message: {
        to: string;
        from: string | { email: string; name?: string };
        subject: string;
        text: string;
        html: string;
        replyTo?: string;
        headers?: Record<string, string>;
      }): Promise<{ messageId: string }>;
    };
    /** Analytics events waiting for the daily flush (Durable Object); see analytics-buffer.ts. */
    ANALYTICS_BUFFER?: AnalyticsBufferNamespace;
    /** Small app state (KV); see src/lib/reminders.ts. */
    STATE?: {
      get(key: string): Promise<string | null>;
      put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
    };
  }
}

export {};

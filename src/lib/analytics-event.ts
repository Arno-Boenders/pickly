/** One analytics_events row as it waits in the buffer (analytics-buffer.ts). */
export type BufferedEvent = {
  id: string;
  name: string;
  path: string | null;
  props: Record<string, string | number | boolean>;
  referrer: string | null;
  device: "mobile" | "tablet" | "desktop";
  country: string | null;
  visitor: string;
  user_id: string | null;
  created_at: string;
};

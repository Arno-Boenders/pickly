import "server-only";

export type ModerationVerdict = "ok" | "flagged" | "unavailable";

/**
 * Checks an uploaded image with OpenAI's free moderation model
 * (https://platform.openai.com/docs/guides/moderation) before it's stored:
 * sexual content, violence, self-harm and the like come back flagged.
 *
 * Without OPENAI_API_KEY (local dev, tests) every image passes. With a key,
 * a failed or slow check is "unavailable" and the upload is refused, since
 * anyone can upload without an account.
 */
export async function moderateImage(bytes: ArrayBuffer, type: string): Promise<ModerationVerdict> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.warn("[moderation] OPENAI_API_KEY not set: image not checked");
    return "ok";
  }

  try {
    const response = await fetch("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "omni-moderation-latest",
        input: [
          {
            type: "image_url",
            image_url: { url: `data:${type};base64,${Buffer.from(bytes).toString("base64")}` },
          },
        ],
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error(`[moderation] check failed (${response.status}): ${await response.text()}`);
      return "unavailable";
    }
    const result = (await response.json()) as { results?: { flagged?: boolean }[] };
    const flagged = result.results?.[0]?.flagged;
    if (typeof flagged !== "boolean") return "unavailable";
    return flagged ? "flagged" : "ok";
  } catch (error) {
    console.error("[moderation] check failed", error);
    return "unavailable";
  }
}

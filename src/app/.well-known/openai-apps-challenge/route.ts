// OpenAI's app submission proves we own the domain by fetching this token,
// which the developer portal shows when submitting (set as a Worker secret).
export function GET() {
  const token = process.env.OPENAI_APPS_CHALLENGE?.trim();
  if (!token) return new Response("Not found", { status: 404 });
  return new Response(token, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

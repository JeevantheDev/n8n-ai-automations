// Supabase Edge Function: turns text into a gte-small embedding (384 numbers).
// Runs on Supabase's built-in AI runtime, so no extra API key is needed.
// Deploy: supabase functions deploy embed --no-verify-jwt
// Secret:  supabase secrets set EMBED_SECRET=<long random string>
// Call:    POST /functions/v1/embed  header x-embed-secret: <secret>  body {"text": "..."}

const session = new Supabase.ai.Session("gte-small");

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  const secret = Deno.env.get("EMBED_SECRET");
  if (!secret || req.headers.get("x-embed-secret") !== secret) return json({ error: "unauthorized" }, 401);

  let text = "";
  try {
    text = String((await req.json()).text || "").trim();
  } catch {
    return json({ error: "body must be JSON: {\"text\": \"...\"}" }, 400);
  }
  if (!text) return json({ error: "text is empty" }, 400);

  // gte-small reads up to 512 tokens; longer text is cut by the tokenizer
  const embedding = await session.run(text.slice(0, 4000), { mean_pool: true, normalize: true });
  return json({ embedding: Array.from(embedding as number[]) });
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

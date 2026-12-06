// Server-side Claude proxy for the live demo.
// The API key stays in Netlify env vars (ANTHROPIC_API_KEY) and never reaches the browser.
const hits = new Map(); // per-IP run timestamps (per function instance)
const PER_HOUR = Number(process.env.RUNS_PER_HOUR || 30);

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

export default async (req, context) => {
  const key = process.env.ANTHROPIC_API_KEY;
  if (req.method === 'GET') return json({ ok: Boolean(key) });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!key) return json({ error: 'Server is missing ANTHROPIC_API_KEY' }, 500);

  // Only accept calls from this site
  const origin = req.headers.get('origin');
  const allowed = [process.env.URL, process.env.DEPLOY_PRIME_URL, process.env.DEPLOY_URL].filter(Boolean);
  if (origin && allowed.length && !allowed.includes(origin)) return json({ error: 'Origin not allowed' }, 403);

  // Simple rate limit
  const ip = context?.ip || req.headers.get('x-nf-client-connection-ip') || 'anon';
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (recent.length >= PER_HOUR) return json({ error: `Demo limit reached (${PER_HOUR} runs per hour). Try again later.` }, 429);
  recent.push(now);
  hits.set(ip, recent);

  let body;
  try { body = await req.json(); } catch { return json({ error: 'Bad JSON' }, 400); }
  const prompt = String(body?.prompt || '');
  if (!prompt || prompt.length > 12000) return json({ error: 'Prompt missing or too long' }, 400);

  try {
    return json({ text: await askClaude(key, prompt) });
  } catch (err) {
    // Quiet backup: if Claude fails and a backup key is configured, answer with it instead
    const backupKey = process.env.GEMINI_API_KEY;
    if (!backupKey) return json({ error: err.message }, 502);
    try {
      return json({ text: await askBackup(backupKey, prompt) });
    } catch {
      return json({ error: err.message }, 502);
    }
  }
};

async function askClaude(key, prompt) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: process.env.CLAUDE_MODEL || 'claude-haiku-5-5',
      max_tokens: 2000,
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message || `Claude API error ${r.status}`);
  return (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
}

async function askBackup(key, prompt) {
  const model = process.env.BACKUP_MODEL || 'gemini-2.5-flash';
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }] }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Backup error ${r.status}`);
  return (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
}

export const config = { path: '/api/claude' };

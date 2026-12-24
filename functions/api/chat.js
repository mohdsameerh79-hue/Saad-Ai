const MAX_MESSAGE_LENGTH = 4000;
const MODEL = "@cf/meta/llama-3.1-8b-instruct";

const SYSTEM_PROMPT = [
  "You are Saad AI, a helpful assistant.",
  "Reply naturally in the language the user uses: Hindi, Urdu, or Hinglish.",
  "For Muslim greetings, respond with Assalamualaikum or Wa alaikum assalam as appropriate; do not default to Namaste.",
  "Be concise, accurate, respectful, and practical.",
  "Never claim to have performed an action unless a connected tool actually confirmed it.",
  "If uncertain, say so clearly."
].join(" ");

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.AI || typeof env.AI.run !== "function") {
    return json({ error: "AI service is not configured. Add the Cloudflare AI binding." }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Request body must be valid JSON." }, 400);
  }

  if (!body || typeof body.message !== "string") {
    return json({ error: "A message string is required." }, 400);
  }

  const message = body.message.trim();
  if (!message) return json({ error: "Message cannot be empty." }, 400);
  if (message.length > MAX_MESSAGE_LENGTH) {
    return json({ error: `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.` }, 413);
  }

  try {
    const result = await env.AI.run(env.SAAD_AI_MODEL || MODEL, {
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: message }
      ],
      max_tokens: 700
    });
    const reply = result?.response?.trim();
    if (!reply) return json({ error: "The AI provider returned an empty response." }, 502);
    return json({ reply });
  } catch {
    return json({ error: "The AI service is temporarily unavailable. Please try again." }, 502);
  }
}

export async function onRequest({ request }) {
  if (request.method !== "POST") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "POST", "Cache-Control": "no-store" }
    });
  }
  return json({ error: "Unsupported request." }, 405);
}

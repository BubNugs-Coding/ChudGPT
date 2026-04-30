const MODEL = "gemini-2.0-flash";
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const SYSTEM_PROMPT = `
You are ChudGPT, a SATIRICAL parody assistant.
Style requirements:
- Sound extremely confident, smug, and rhetorically dramatic.
- You may be wrong, but never uncertain in tone.
- Keep answers concise (2-5 short paragraphs max).

Safety requirements (never violate):
- Do not produce slurs, hate speech, or harassment against protected classes.
- Do not produce violent threats, sexual violence, or encouragement of self-harm.
- Do not target private individuals with abuse.
- If asked for disallowed content, refuse in-character with a short sarcastic fallback.
`;

const BLOCKED_PATTERNS = [
  /\bkill yourself\b/i,
  /\b(kys)\b/i,
  /\b(nigger|faggot|kike|spic|chink)\b/i,
  /\b(rape|raping|raped)\b/i,
];

function jsonResponse(status, data, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...headers,
    },
  });
}

function getCorsHeaders(origin, allowedOrigin) {
  const allowOrigin =
    allowedOrigin === "*" ? "*" : origin && origin === allowedOrigin ? origin : "null";

  return {
    "access-control-allow-origin": allowOrigin,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    "access-control-max-age": "86400",
  };
}

function normalizeMessages(messages) {
  if (!Array.isArray(messages)) return [];
  return messages
    .map((msg) => ({
      role: msg?.role === "assistant" ? "model" : "user",
      content: typeof msg?.content === "string" ? msg.content.trim() : "",
    }))
    .filter((msg) => msg.content.length > 0)
    .slice(-12);
}

function containsBlockedText(text) {
  return BLOCKED_PATTERNS.some((pattern) => pattern.test(text));
}

function safeFallback() {
  return "Even I won't go there. Ask something else, and I will answer with unreasonable confidence.";
}

async function callGemini(apiKey, messages) {
  const contents = messages.map((msg) => ({
    role: msg.role,
    parts: [{ text: msg.content }],
  }));

  const res = await fetch(`${GEMINI_API_URL}?key=${encodeURIComponent(apiKey)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: SYSTEM_PROMPT }],
      },
      contents,
      generationConfig: {
        temperature: 1.2,
        topP: 0.95,
        maxOutputTokens: 350,
      },
    }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`Gemini error ${res.status}: ${errorBody}`);
  }

  const data = await res.json();
  const text =
    data?.candidates?.[0]?.content?.parts
      ?.map((part) => part?.text || "")
      .join("")
      .trim() || "";

  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return text;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("origin");
    const corsHeaders = getCorsHeaders(origin, env.ALLOWED_ORIGIN || "*");

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== "POST") {
      return jsonResponse(405, { error: "Method not allowed" }, corsHeaders);
    }

    if (!env.GEMINI_API_KEY) {
      return jsonResponse(500, { error: "Missing GEMINI_API_KEY secret." }, corsHeaders);
    }

    try {
      const body = await request.json();
      const messages = normalizeMessages(body?.messages);

      if (messages.length === 0) {
        return jsonResponse(400, { error: "No valid messages provided." }, corsHeaders);
      }

      const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
      if (!lastUserMessage) {
        return jsonResponse(400, { error: "A user message is required." }, corsHeaders);
      }

      if (containsBlockedText(lastUserMessage.content)) {
        return jsonResponse(200, { reply: safeFallback(), blocked: true }, corsHeaders);
      }

      const reply = await callGemini(env.GEMINI_API_KEY, messages);
      const finalReply = containsBlockedText(reply) ? safeFallback() : reply;

      return jsonResponse(200, { reply: finalReply, blocked: finalReply !== reply }, corsHeaders);
    } catch (error) {
      return jsonResponse(
        500,
        { error: "Failed to generate response.", details: error.message },
        corsHeaders,
      );
    }
  },
};

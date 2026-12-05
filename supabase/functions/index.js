// Supabase Edge Function: extract-lyrics
//
// Proxies lyric-extraction requests to the Anthropic API. The Anthropic key
// lives only in this function's server-side environment (set via
// `supabase secrets set`) — it is never sent to, or bundled into, the
// client app, so it can't be extracted from an installed APK/IPA.
//
// The client sends just { input: "<pasted lyrics or URL>" }. This function
// builds the actual prompt and model choice, so those can be changed later
// without shipping a new app build.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

function buildPrompt(input) {
  return `Extract song lyrics from this URL or text: "${input}".
Return ONLY a JSON object (no markdown, no backticks) with this exact structure:
{
  "title": "Song Title",
  "artist": "Artist Name",
  "keywords": ["word1","word2","word3"],
  "sections": [
    {"type":"verse","label":"Verse 1","text":"line1\\nline2"},
    {"type":"chorus","label":"Chorus","text":"line1\\nline2"}
  ]
}
Types must be "verse", "chorus", or "bridge".
If you cannot extract lyrics, return {"error":"Could not extract lyrics from this source"}.`;
}

serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  // This function always replies with HTTP 200 — even for input errors,
  // missing config, or Anthropic-side failures — and encodes the actual
  // outcome in the JSON body as either a normal Anthropic response or
  // { error: { message } }. The Supabase JS client treats any non-2xx as
  // a thrown, hard-to-inspect error, so pushing all "soft" failures into
  // the 200 body instead keeps client-side handling simple: one shape to
  // parse either way.
  const reply = (body) =>
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method !== "POST") {
    return reply({ error: { message: "Method not allowed" } });
  }

  let input;
  try {
    const body = await req.json();
    input = body?.input;
  } catch {
    return reply({ error: { message: "Invalid request body" } });
  }

  if (!input || typeof input !== "string" || !input.trim()) {
    return reply({ error: { message: "Missing lyrics/URL input" } });
  }

  const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!anthropicKey) {
    return reply({
      error: {
        message: "Server is not configured (missing ANTHROPIC_API_KEY)",
      },
    });
  }

  try {
    const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": anthropicKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 4096,
        messages: [{ role: "user", content: buildPrompt(input) }],
      }),
    });

    const data = await anthropicRes.json();

    // Pass Anthropic's response straight through (success or its own
    // { error: {...} } shape) — same body shape either way.
    return reply(data);
  } catch (err) {
    return reply({
      error: {
        message: err instanceof Error ? err.message : "Unexpected error",
      },
    });
  }
});

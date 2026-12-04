import { serve } from "https://deno.land/std@0.177.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PROMPT = `You are a DSA curriculum architect. Analyze the user's DSA sheet content (CSV, spreadsheet text, markdown, or list of LeetCode URLs/problems) and organize every problem into a clean 3-level hierarchy:
Topic -> Pattern -> Sub-Pattern -> Questions.

Return ONLY valid JSON matching this exact schema:
{
  "topics": [
    {
      "name": "string",
      "patterns": [
        {
          "name": "string",
          "sub_patterns": [
            {
              "name": "string",
              "questions": [
                {
                  "leetcode_no": 1,
                  "title": "Two Sum",
                  "title_slug": "two-sum",
                  "difficulty": "Easy"
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}

Rules:
- "difficulty" MUST be one of "Easy", "Medium", or "Hard".
- "leetcode_no" MUST be a positive integer (infer the standard LeetCode number if only a slug or title is provided, or use 0 if unknown).
- "title_slug" MUST be kebab-case matching LeetCode's URL slug (e.g. "two-sum").
- Group related problems sensibly into Topics (e.g. "Arrays & Hashing", "Two Pointers", "Trees", "Graphs", "Dynamic Programming"), Patterns, and Sub-Patterns.
- Do not include markdown fences or any text outside the JSON object.`;

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { content, provider = "gemini" } = await req.json();

    if (!content || typeof content !== "string" || !content.trim()) {
      return new Response(
        JSON.stringify({ error: "Content is required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const clippedContent = content.slice(0, 60000);
    let parsed: unknown;

    if (provider === "openai") {
      const apiKey = Deno.env.get("OPENAI_API_KEY");
      if (!apiKey) {
        return new Response(
          JSON.stringify({ error: "OPENAI_API_KEY is not configured in Supabase secrets." }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: `Analyze this DSA sheet:\n\n${clippedContent}` },
          ],
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`OpenAI API error (${res.status}): ${errBody}`);
      }

      const data = await res.json();
      const rawText = data?.choices?.[0]?.message?.content ?? "";
      parsed = extractJson(rawText);
    } else {
      const apiKey = Deno.env.get("GEMINI_API_KEY");
      if (!apiKey) {
        return new Response(
          JSON.stringify({ error: "GEMINI_API_KEY is not configured in Supabase secrets." }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  { text: `${SYSTEM_PROMPT}\n\nAnalyze this DSA sheet:\n\n${clippedContent}` },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
            },
          }),
        },
      );

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`Gemini API error (${res.status}): ${errBody}`);
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      parsed = extractJson(rawText);
    }

    return new Response(JSON.stringify(parsed), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to analyze DSA sheet";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

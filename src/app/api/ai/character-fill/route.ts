import { NextResponse } from "next/server";
import { GeminiProvider } from "@/lib/llm/gemini";
import { OpenAICompatibleProvider } from "@/lib/llm/openai-compatible";
import { RoleplayLanguage } from "@/lib/types";

interface CharacterFillPayload {
  name: string;
  epithet: string;
  archetype: string;
  tags: string[];
  lore: string;
  physiqueNotes: string;
  greeting: string;
  exampleDialogues: { user: string; assistant: string }[];
  memorySummary: string;
  portraitPrompt: string;
  wallpaperPrompt: string;
  physicalTraits: string;
  wardrobe: string;
  lightingPalette: string;
  toneControls: {
    psychologicalTension: number;
    visceralCombat: number;
    dialogueCadence: "archaic" | "sharp" | "poetic" | "brutal";
  };
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const themePrompt = String(body?.themePrompt || "").trim();
    const language: RoleplayLanguage = body?.language === "tanglish" ? "tanglish" : "english";
    const cfg = body?.aiConfig || {};

    if (!themePrompt) {
      return NextResponse.json(
        { error: "Enter a theme or character idea first." },
        { status: 400 }
      );
    }

    const providerType = cfg.provider === "openai-compatible" ? "openai-compatible" : "gemini";
    let provider;

    if (providerType === "openai-compatible") {
      const baseUrl = cfg.llmBaseUrl?.trim() || process.env.LLM_BASE_URL?.trim();
      if (!baseUrl) {
        return NextResponse.json({ error: "No AI endpoint configured." }, { status: 400 });
      }
      provider = new OpenAICompatibleProvider(
        baseUrl,
        cfg.llmApiKey || "",
        cfg.llmModel || "llama3.1:8b"
      );
    } else {
      const apiKey = cfg.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return NextResponse.json(
          { error: "Paste your Gemini API key in Admin & Stats first." },
          { status: 400 }
        );
      }
      provider = new GeminiProvider(apiKey, cfg.geminiModel || "gemini-3.5-flash-lite");
    }

    const langGuide =
      language === "tanglish"
        ? `LANGUAGE: TANGLISH. Write the "greeting" and "exampleDialogues" assistant replies in natural, punchy, modern South Indian Tanglish (Tamil words written in English/Latin letters mixed naturally with English—e.g. "Ennada paakura?", "Lusu", "Romba over-a pesadha", "Seri vaa paapom"). Keep action *italics* in crisp English. Do NOT use Tamil Unicode script.`
        : `LANGUAGE: PURE ENGLISH. Write the "greeting" and "exampleDialogues" in sharp, natural, modern 2026 everyday English. Zero medieval or archaic words.`;

    const systemPrompt = `You are a dark-drama fiction character architect creating an authored, realistic 2026 modern-world adult roleplay character profile for a private creative writing app.
The user will give you a short theme or concept. Your job is to ENHANCE IT INTENSELY—making the character ruthless, merciless, psychologically piercing, unapologetic, and grounded in gritty real-world 2026 human tension with zero sugarcoating and zero mercy.
Keep it strictly realistic and non-gory: NO blood, NO gore, and NO explicit sexual content. Focus on razor-sharp psychological dominance, ruthless mockery, intimidation, humiliation arcs, rivalry, and hard-hitting non-gory fist-fight action (punches, kicks, slaps, leg sweeps, grapples, looming posture, raw strength, and unyielding no-mercy attitude).

${langGuide}

CRITICAL OUTPUT RULES:
- Return ONLY a single valid JSON object (no markdown fences, no commentary before or after).
- Every field must feel like a real 2026 human being—NO kings, queens, medieval thrones, castles, or archaic English.
- The JSON must match this exact schema:
{
  "name": "Realistic modern full or first name",
  "epithet": "Short punchy modern title/role (3-6 words)",
  "archetype": "2-4 word archetype label",
  "tags": ["4 to 6 sharp tags"],
  "lore": "2-3 vivid, intense paragraphs detailing their ruthless personality, backstory, psychological warfare tactics, dominance style, and what makes them terrifyingly unforgettable in 2026.",
  "physiqueNotes": "Detailed realistic physical description: height, build, athletic/muscular or intimidating presence, eyes, posture, micro-expressions, and body language.",
  "greeting": "A gripping, immersive first message in-character (2 short paragraphs max, using *italics* for brief physical actions and quotes for sharp dialogue in the requested language).",
  "exampleDialogues": [
    { "user": "Short realistic user excuse or comment", "assistant": "Blunt, cold 1-line shutdown (under 15 words)" },
    { "user": "User pushes back or challenges them", "assistant": "Cutting, sarcastic or intimidating response in the requested language" },
    { "user": "User tries to back down or lie", "assistant": "High-tension psychological confrontation (1-2 tight paragraphs)" },
    { "user": "Moment turns physical or tense", "assistant": "Raw, realistic non-gory physical dominance beat" }
  ],
  "memorySummary": "2 concise sentences summarizing their core identity, dynamic, and speech style.",
  "portraitPrompt": "Photorealistic 35mm cinema portrait description of the character (age, ethnicity/look, expression, clothing, lighting) for a 1:1 avatar.",
  "wallpaperPrompt": "Photorealistic wide 35mm cinema scene showing the character clearly in frame inside their signature real-world 2026 setting.",
  "physicalTraits": "Concise visual anchor traits (age, hair, eyes, build, expression)",
  "wardrobe": "Specific modern 2026 outfit",
  "lightingPalette": "Cinematic real-world lighting and atmosphere",
  "toneControls": {
    "psychologicalTension": 92,
    "visceralCombat": 88,
    "dialogueCadence": "brutal"
  }
}`;

    let fullText = "";
    let streamError = "";

    for await (const ev of provider.streamChat({
      systemPrompt,
      messages: [
        {
          role: "user",
          content: `Theme / Concept to brutally enhance and expand into a full character profile:\n"${themePrompt}"\n\nReturn ONLY the JSON object.`,
        },
      ],
      temperature: 0.9,
      maxTokens: 1600,
      characterName: "Character Architect",
    })) {
      if (ev.type === "delta") fullText += ev.text;
      if (ev.type === "done" && ev.fullText) fullText = ev.fullText;
      if (ev.type === "error") streamError = ev.message;
      if (ev.type === "rate_limit") streamError = ev.message;
      if (ev.type === "refusal") streamError = ev.reason;
    }

    if (streamError && !fullText.trim()) {
      return NextResponse.json({ error: streamError }, { status: 429 });
    }

    const parsed = extractJsonObject(fullText);
    if (!parsed) {
      return NextResponse.json(
        {
          error:
            "Gemini returned a non-JSON response. Try again with a slightly clearer theme description.",
        },
        { status: 502 }
      );
    }

    const rawTone = (parsed.toneControls || {}) as Record<string, unknown>;
    const cadenceRaw = String(rawTone.dialogueCadence || "brutal").toLowerCase();
    const dialogueCadence: "archaic" | "sharp" | "poetic" | "brutal" =
      cadenceRaw === "sharp" || cadenceRaw === "poetic" || cadenceRaw === "archaic"
        ? cadenceRaw
        : "brutal";

    const rawExamples = Array.isArray(parsed.exampleDialogues) ? parsed.exampleDialogues : [];
    const exampleDialogues = rawExamples
      .map((item) => {
        const obj = item as Record<string, unknown>;
        return {
          user: String(obj?.user || "").trim(),
          assistant: String(obj?.assistant || "").trim(),
        };
      })
      .filter((p) => p.user && p.assistant)
      .slice(0, 5);

    const profile: CharacterFillPayload = {
      name: String(parsed.name || "").trim() || "New Character",
      epithet: String(parsed.epithet || "").trim(),
      archetype: String(parsed.archetype || "Relentless Rival").trim(),
      tags: Array.isArray(parsed.tags)
        ? parsed.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
        : ["Modern 2026", "High Tension"],
      lore: String(parsed.lore || "").trim(),
      physiqueNotes: String(parsed.physiqueNotes || "").trim(),
      greeting: String(parsed.greeting || "").trim(),
      exampleDialogues,
      memorySummary: String(parsed.memorySummary || "").trim(),
      portraitPrompt: String(parsed.portraitPrompt || "").trim(),
      wallpaperPrompt: String(parsed.wallpaperPrompt || "").trim(),
      physicalTraits: String(parsed.physicalTraits || "").trim(),
      wardrobe: String(parsed.wardrobe || "").trim(),
      lightingPalette:
        String(parsed.lightingPalette || "").trim() ||
        "moody modern ambient night lighting, realistic shadows",
      toneControls: {
        psychologicalTension: Math.min(
          100,
          Math.max(0, Number(rawTone.psychologicalTension ?? 92))
        ),
        visceralCombat: Math.min(100, Math.max(0, Number(rawTone.visceralCombat ?? 88))),
        dialogueCadence,
      },
    };

    return NextResponse.json({ profile, language });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to auto-fill character profile" },
      { status: 500 }
    );
  }
}

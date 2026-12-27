import { NextResponse } from "next/server";
import { GeminiProvider } from "@/lib/llm/gemini";
import { OpenAICompatibleProvider } from "@/lib/llm/openai-compatible";
import { RoleplayLanguage } from "@/lib/types";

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
    const char = body?.character;
    const cfg = body?.aiConfig || {};

    if (!char?.name) {
      return NextResponse.json({ error: "Character data is required." }, { status: 400 });
    }

    const language: RoleplayLanguage = char.language === "tanglish" ? "tanglish" : "english";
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

    const langRule =
      language === "tanglish"
        ? `Write spoken dialogue in natural, raw South Indian Tanglish (Tamil words in English letters mixed with English). Keep brief *action italics* in English.`
        : `Write spoken dialogue in raw, natural 2026 everyday English with contractions, fragments, and sharp attitude.`;

    const systemPrompt = `You upgrade existing roleplay characters so they sound 100% raw, brutal, human, and natural—never like a polite AI chatbot.
Given an existing character's name, archetype, and lore, generate 4 varied-length example dialogues that lock in their exact voice:
1. A blunt, cold 1-line shutdown (under 15 words).
2. A sharp, sarcastic or mocking pushback when the user makes an excuse.
3. A high-tension psychological confrontation (1-2 tight paragraphs).
4. A raw physical intimidation or dominance beat (realistic, non-gory, no blood).

${langRule}
NEVER use AI clichés ("a smirk plays on her lips", "the air crackles", "you're playing a dangerous game").
Return ONLY a valid JSON object (no markdown fences):
{
  "exampleDialogues": [
    { "user": "...", "assistant": "..." },
    { "user": "...", "assistant": "..." },
    { "user": "...", "assistant": "..." },
    { "user": "...", "assistant": "..." }
  ],
  "dialogueCadence": "brutal" | "sharp",
  "psychologicalTension": 90,
  "visceralCombat": 85
}`;

    const userPrompt = `Upgrade this existing character's voice without changing their identity:
Name: ${char.name}
Epithet: ${char.epithet || ""}
Archetype: ${char.archetype || ""}
Tags: ${Array.isArray(char.tags) ? char.tags.join(", ") : ""}
Lore: ${char.lore || ""}
Physique: ${char.physiqueNotes || ""}

Return ONLY the JSON object.`;

    let fullText = "";
    let streamError = "";

    for await (const ev of provider.streamChat({
      systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
      temperature: 0.92,
      topP: 0.93,
      topK: 48,
      maxTokens: 1100,
      characterName: char.name,
    })) {
      if (ev.type === "delta") fullText += ev.text;
      if (ev.type === "done" && ev.fullText) fullText = ev.fullText;
      if (ev.type === "error" || ev.type === "rate_limit") streamError = ev.message;
      if (ev.type === "refusal") streamError = ev.reason;
    }

    if (streamError && !fullText.trim()) {
      return NextResponse.json({ error: streamError }, { status: 429 });
    }

    const parsed = extractJsonObject(fullText);
    if (!parsed || !Array.isArray(parsed.exampleDialogues)) {
      return NextResponse.json(
        { error: "Could not parse upgraded voice examples. Try again." },
        { status: 502 }
      );
    }

    const exampleDialogues = parsed.exampleDialogues
      .map((item) => {
        const obj = item as Record<string, unknown>;
        return {
          user: String(obj?.user || "").trim(),
          assistant: String(obj?.assistant || "").trim(),
        };
      })
      .filter((p) => p.user && p.assistant)
      .slice(0, 5);

    if (exampleDialogues.length === 0) {
      return NextResponse.json(
        { error: "No valid dialogue examples were generated." },
        { status: 502 }
      );
    }

    const cadenceRaw = String(parsed.dialogueCadence || "brutal").toLowerCase();
    const dialogueCadence = cadenceRaw === "sharp" ? "sharp" : "brutal";

    return NextResponse.json({
      exampleDialogues,
      toneControls: {
        psychologicalTension: Math.min(
          100,
          Math.max(70, Number(parsed.psychologicalTension ?? 92))
        ),
        visceralCombat: Math.min(
          100,
          Math.max(60, Number(parsed.visceralCombat ?? 86))
        ),
        dialogueCadence,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to upgrade character voice" },
      { status: 500 }
    );
  }
}

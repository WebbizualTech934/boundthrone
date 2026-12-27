import { NextResponse } from "next/server";
import { GeminiProvider } from "@/lib/llm/gemini";
import { OpenAICompatibleProvider } from "@/lib/llm/openai-compatible";
import {
  AppearanceDetails,
  RoleplayLanguage,
  RoleplayModules,
} from "@/lib/types";

interface CharacterFillPayload {
  name: string;
  epithet: string;
  archetype: string;
  tags: string[];
  shortDescription: string;
  longDescription: string;
  greeting: string;
  memorySummary: string;
  appearanceDetails: AppearanceDetails;
  roleplayModules: RoleplayModules;
  exampleDialogues: { user: string; assistant: string }[];
  toneControls: {
    psychologicalTension: number;
    visceralCombat: number;
    dialogueCadence: "archaic" | "sharp" | "poetic" | "brutal";
  };
}

function parseTaggedSections(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  const regex = /===\s*([A-Z0-9_]+)\s*===/g;
  const matches: { key: string; start: number; end: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(raw)) !== null) {
    matches.push({ key: m[1], start: m.index, end: regex.lastIndex });
  }
  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    const next = matches[i + 1];
    const value = raw.slice(cur.end, next ? next.start : raw.length).trim();
    result[cur.key] = value;
  }
  return result;
}

function parseRating(val: string | undefined, fallback: number): number {
  const match = (val || "").match(/\d+/);
  if (!match) return fallback;
  const num = Number.parseInt(match[0], 10);
  if (Number.isNaN(num)) return fallback;
  return Math.min(10, Math.max(1, num));
}

function parseExamples(raw: string | undefined): { user: string; assistant: string }[] {
  if (!raw) return [];
  const pairs: { user: string; assistant: string }[] = [];
  const blocks = raw.split(/\n\s*\n+/);
  for (const block of blocks) {
    const userMatch = block.match(/USER:\s*([\s\S]*?)(?=\nCHAR:|$)/i);
    const charMatch = block.match(/CHAR:\s*([\s\S]*)/i);
    if (userMatch && charMatch) {
      const user = userMatch[1].trim();
      const assistant = charMatch[1].trim();
      if (user && assistant) pairs.push({ user, assistant });
    }
  }
  return pairs.slice(0, 5);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const overview = String(body?.themePrompt || body?.overview || "").trim();
    const language: RoleplayLanguage = body?.language === "tanglish" ? "tanglish" : "english";
    const mode = body?.mode === "expand-long" ? "expand-long" : "full";
    const cfg = body?.aiConfig || {};

    if (!overview) {
      return NextResponse.json(
        { error: "Paste a character overview first." },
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
        ? `LANGUAGE: TANGLISH. Write GREETING, VERBAL_HUMILIATION phrases, and EXAMPLE_DIALOGUES in natural, raw modern South Indian Tanglish (Tamil words in English letters mixed seamlessly with English). Keep action *italics* in crisp English.`
        : `LANGUAGE: PURE ENGLISH. Write in raw, natural 2026 everyday English with zero archaic or theatrical phrasing.`;

    if (mode === "expand-long") {
      let expanded = "";
      let streamError = "";
      for await (const ev of provider.streamChat({
        systemPrompt: `You expand a character overview into a rich, raw, realistic 2026 long character description (plain prose, NO JSON, NO markdown code blocks, 2500-5000 characters). Cover backstory, psychology, dominance triggers, fighting mindset, verbal edge, vulnerabilities/boundaries, and how they command every room. Keep it realistic and non-gory (no blood, no gore, no explicit sexual content). ${langGuide}`,
        messages: [{ role: "user", content: overview }],
        temperature: 0.9,
        topP: 0.93,
        topK: 48,
        maxTokens: 2048,
        characterName: "Character Architect",
      })) {
        if (ev.type === "delta") expanded += ev.text;
        if (ev.type === "done" && ev.fullText) expanded = ev.fullText;
        if (ev.type === "error" || ev.type === "rate_limit") streamError = ev.message;
        if (ev.type === "refusal") streamError = ev.reason;
      }
      if (streamError && !expanded.trim()) {
        return NextResponse.json({ error: streamError }, { status: 429 });
      }
      return NextResponse.json({
        longDescription: expanded.trim().slice(0, 12000),
      });
    }

    const systemPrompt = `You are a dark-drama fiction character architect converting a user's plain-text overview into a complete, raw, realistic 2026 roleplay character profile.
Make the character raw, unapologetic, psychologically intense, and realistic—NO JSON, NO markdown fences, NO blood/gore, NO explicit sexual content.
${langGuide}

OUTPUT FORMAT (STRICT — use these exact ===TAG=== headers in plain text, NEVER output JSON):

===NAME===
Realistic modern name

===EPITHET===
Short punchy 3-6 word title

===ARCHETYPE===
2-4 word archetype

===TAGS===
4 to 6 comma-separated tags

===BICEPS===
Detailed realistic description of biceps/arms

===THIGHS===
Detailed realistic description of thighs

===CALVES===
Detailed realistic description of calves

===SKINTONE===
Natural skin tone description

===DRESS===
Specific modern 2026 outfit/dress

===LOCATION===
Signature real-world 2026 location

===HAIRSTYLE===
Specific hairstyle

===WALLPAPER_SCENARIO===
Exact photorealistic pose, expression, camera framing, and lighting for their wallpaper

===SHORT_DESCRIPTION===
Vivid, raw character summary (150-350 words, strictly under 1000 words, plain text)

===FIGHTING_STYLE===
Detailed realistic non-gory fighting style, combat rhythm, and physical pressure

===FIGHTING_RATING===
Number from 1 to 10

===VERBAL_HUMILIATION===
How they dismantle confidence verbally, tone, sharp taunts, silence, and mind games

===VERBAL_RATING===
Number from 1 to 10

===SIGNATURE_MOVES===
3 to 5 realistic signature physical moves/holds/strikes performed naturally during roleplay scenes

===SIGNATURE_RATING===
Number from 1 to 10

===HUMILIATION_METHODS===
Calculated psychological/situational humiliation tactics they use

===HUMILIATION_RATING===
Number from 1 to 10

===WORSHIP_METHODS===
Specific dominance/worship moves and rituals they demand or enforce during roleplay

===WORSHIP_RATING===
Number from 1 to 10

===LONG_DESCRIPTION===
Deep, vivid multi-paragraph character bible (1500-3500 characters) covering backstory, psychology, dominance style, triggers, habits, and dynamics

===GREETING===
Gripping first message in-character (1-2 tight paragraphs using *italics* for actions and "quotes" for spoken lines)

===MEMORY_SUMMARY===
2 concise sentences summarizing core identity and speech style

===EXAMPLE_DIALOGUES===
USER: Short user excuse or comment
CHAR: Blunt 1-line raw shutdown (under 15 words)

USER: User pushes back
CHAR: Cutting sarcastic pushback

USER: User tries to back down
CHAR: High-tension psychological confrontation

USER: Scene turns physical
CHAR: Raw non-gory physical dominance beat`;

    let fullText = "";
    let streamError = "";

    for await (const ev of provider.streamChat({
      systemPrompt,
      messages: [
        {
          role: "user",
          content: `Fill every ===TAG=== section from this overview (plain text only, NO JSON):\n\n${overview}`,
        },
      ],
      temperature: 0.9,
      topP: 0.93,
      topK: 48,
      maxTokens: 3200,
      characterName: "Character Architect",
    })) {
      if (ev.type === "delta") fullText += ev.text;
      if (ev.type === "done" && ev.fullText) fullText = ev.fullText;
      if (ev.type === "error" || ev.type === "rate_limit") streamError = ev.message;
      if (ev.type === "refusal") streamError = ev.reason;
    }

    if (streamError && !fullText.trim()) {
      return NextResponse.json({ error: streamError }, { status: 429 });
    }

    const s = parseTaggedSections(fullText);

    const fightingRating = parseRating(s.FIGHTING_RATING, 9);
    const verbalRating = parseRating(s.VERBAL_RATING, 9);
    const signatureRating = parseRating(s.SIGNATURE_RATING, 9);
    const humiliationRating = parseRating(s.HUMILIATION_RATING, 8);
    const worshipRating = parseRating(s.WORSHIP_RATING, 8);

    const profile: CharacterFillPayload = {
      name: s.NAME || "New Character",
      epithet: s.EPITHET || "",
      archetype: s.ARCHETYPE || "Relentless Rival",
      tags: (s.TAGS || "Modern 2026, High Tension")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 8),
      shortDescription: (s.SHORT_DESCRIPTION || overview).slice(0, 6500),
      longDescription: (s.LONG_DESCRIPTION || s.SHORT_DESCRIPTION || overview).slice(0, 12000),
      greeting: s.GREETING || "",
      memorySummary: s.MEMORY_SUMMARY || "",
      appearanceDetails: {
        biceps: s.BICEPS || "",
        thighs: s.THIGHS || "",
        calves: s.CALVES || "",
        skinTone: s.SKINTONE || "",
        dress: s.DRESS || "",
        location: s.LOCATION || "",
        hairstyle: s.HAIRSTYLE || "",
        wallpaperScenario: s.WALLPAPER_SCENARIO || "",
      },
      roleplayModules: {
        fightingStyle: { text: s.FIGHTING_STYLE || "", rating: fightingRating },
        verbalHumiliation: { text: s.VERBAL_HUMILIATION || "", rating: verbalRating },
        signatureMoves: { text: s.SIGNATURE_MOVES || "", rating: signatureRating },
        humiliationMethods: { text: s.HUMILIATION_METHODS || "", rating: humiliationRating },
        worshipMethods: { text: s.WORSHIP_METHODS || "", rating: worshipRating },
      },
      exampleDialogues: parseExamples(s.EXAMPLE_DIALOGUES),
      toneControls: {
        psychologicalTension: Math.min(100, Math.max(60, Math.round(((verbalRating + humiliationRating) / 2) * 10))),
        visceralCombat: Math.min(100, Math.max(50, Math.round(((fightingRating + signatureRating) / 2) * 10))),
        dialogueCadence: "brutal",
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

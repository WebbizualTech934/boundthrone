import { NextResponse } from "next/server";
import { AppearanceDetails } from "@/lib/types";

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
    result[cur.key] = raw.slice(cur.end, next ? next.start : raw.length).trim();
  }
  return result;
}

const VISION_PROMPT = `Analyze this uploaded photograph of a person carefully and describe ONLY what is visibly present in realistic, vivid, grounded detail (plain text, NO JSON, NO markdown fences).
Fill these exact ===TAG=== sections:

===BICEPS===
Visible arm/bicep/shoulder build and tone (concise 1 line)

===THIGHS===
Visible thigh/leg build (or natural athletic proportion matching the visible physique if legs aren't in frame)

===CALVES===
Visible calf/lower-leg build (or natural matching proportion if not in frame)

===SKINTONE===
Exact natural skin tone visible in the photo

===DRESS===
Exact outfit, colors, fabric, and clothing style visible

===LOCATION===
Exact real-world background/location/setting visible

===HAIRSTYLE===
Exact hair color, length, texture, and hairstyle visible

===WALLPAPER_SCENARIO===
Exact pose, facial expression, lighting, and camera framing visible in this photo`;

async function analyzeWithOpenRouterVision(
  apiKey: string,
  model: string,
  imageDataUrl: string
): Promise<string | null> {
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": "https://boundthrone.netlify.app",
        "X-Title": "Bound Throne",
      },
      body: JSON.stringify({
        model,
        max_tokens: 650,
        temperature: 0.3,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: VISION_PROMPT },
              { type: "image_url", image_url: { url: imageDataUrl } },
            ],
          },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    return typeof text === "string" && text.trim().length > 15 ? text.trim() : null;
  } catch {
    return null;
  }
}

async function analyzeWithGeminiVision(
  apiKey: string,
  model: string,
  imageDataUrl: string
): Promise<string | null> {
  const match = imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  const mimeType = match[1];
  const base64Data = match[2];

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: VISION_PROMPT },
              { inlineData: { mimeType, data: base64Data } },
            ],
          },
        ],
        generationConfig: { temperature: 0.3, maxOutputTokens: 650 },
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return typeof text === "string" && text.trim().length > 15 ? text.trim() : null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const imageDataUrl = String(body?.imageDataUrl || "").trim();
    const cfg = body?.aiConfig || {};

    if (!imageDataUrl.startsWith("data:image/")) {
      return NextResponse.json(
        { error: "Valid uploaded image data URL is required." },
        { status: 400 }
      );
    }

    const geminiKey = cfg?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim() || "";
    const openRouterKey =
      (cfg?.llmApiKey?.trim()?.startsWith("sk-or-") ? cfg.llmApiKey.trim() : "") ||
      process.env.OPENROUTER_API_KEY?.trim() ||
      "";

    let rawText: string | null = null;

    // 1. Try OpenRouter free vision models first (Gemma 4 31B -> Gemma 4 26B -> Nemotron VL)
    if (openRouterKey) {
      for (const model of [
        "google/gemma-4-31b-it:free",
        "google/gemma-4-26b-a4b-it:free",
        "nvidia/nemotron-3.5-super-vl:free",
      ]) {
        rawText = await analyzeWithOpenRouterVision(openRouterKey, model, imageDataUrl);
        if (rawText) break;
      }
    }

    // 2. Fallback to Gemini multimodal vision if configured
    if (!rawText && geminiKey) {
      for (const model of [
        cfg?.geminiModel?.trim() || "gemini-2.5-flash",
        "gemini-2.5-flash",
        "gemini-2.0-flash",
      ]) {
        rawText = await analyzeWithGeminiVision(geminiKey, model, imageDataUrl);
        if (rawText) break;
      }
    }

    if (!rawText) {
      return NextResponse.json(
        {
          error:
            "Image uploaded, but no Vision API key (OpenRouter or Gemini) responded to auto-extract traits.",
        },
        { status: 502 }
      );
    }

    const s = parseTaggedSections(rawText);
    const appearanceDetails: Partial<AppearanceDetails> = {
      ...(s.BICEPS ? { biceps: s.BICEPS } : {}),
      ...(s.THIGHS ? { thighs: s.THIGHS } : {}),
      ...(s.CALVES ? { calves: s.CALVES } : {}),
      ...(s.SKINTONE ? { skinTone: s.SKINTONE } : {}),
      ...(s.DRESS ? { dress: s.DRESS } : {}),
      ...(s.LOCATION ? { location: s.LOCATION } : {}),
      ...(s.HAIRSTYLE ? { hairstyle: s.HAIRSTYLE } : {}),
      ...(s.WALLPAPER_SCENARIO ? { wallpaperScenario: s.WALLPAPER_SCENARIO } : {}),
    };

    return NextResponse.json({ appearanceDetails });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to analyze uploaded image" },
      { status: 500 }
    );
  }
}

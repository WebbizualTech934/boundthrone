import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { GeminiImageProvider, OpenAICompatibleImageProvider } from "@/lib/image/providers";

const aiImageSchema = z.object({
  characterName: z.string().optional().default("Environment"),
  scenePrompt: z.string().min(3).max(800),
  priorScenePrompt: z.string().nullable().optional(),
  visualAnchor: z
    .object({
      id: z.string().optional(),
      characterId: z.string().optional(),
      stylePrompt: z.string().optional(),
      physicalTraits: z.string().optional(),
      wardrobe: z.string().optional(),
      lightingPalette: z.string().optional(),
      negativePrompt: z.string().optional(),
      referenceImageUrl: z.string().nullable().optional(),
      seed: z.number().nullable().optional(),
    })
    .nullable()
    .optional(),
  aiConfig: z
    .object({
      imageProvider: z.enum(["gemini", "openai-compatible"]).optional(),
      geminiApiKey: z.string().optional(),
      geminiModel: z.string().optional(),
      geminiImageModel: z.string().optional(),
      imageBaseUrl: z.string().optional(),
      imageApiKey: z.string().optional(),
      imageModel: z.string().optional(),
    })
    .optional(),
});

async function refinePromptWithGeminiText(
  apiKey: string,
  model: string,
  rawPrompt: string,
  characterName: string,
  styleHint?: string
): Promise<string> {
  if (!apiKey) return rawPrompt;
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model || "gemini-3.5-flash-lite"
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `Rewrite this into one concise, vivid photorealistic 35mm photography image prompt (max 35 words, modern 2026 real-world look, no text, no watermarks). Subject: ${characterName}. Style: ${
                  styleHint || "photorealistic 35mm cinema still, moody realistic lighting"
                }. Scene: ${rawPrompt}`,
              },
            ],
          },
        ],
        generationConfig: { temperature: 0.5, maxOutputTokens: 80 },
      }),
    });
    if (!res.ok) return rawPrompt;
    const data = await res.json();
    const refined = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return refined && refined.length > 8 ? refined.replace(/\n+/g, " ").slice(0, 260) : rawPrompt;
  } catch {
    return rawPrompt;
  }
}

export async function POST(req: Request) {
  try {
    const body = aiImageSchema.parse(await req.json());
    const providerType = body.aiConfig?.imageProvider || "gemini";
    const apiKey = body.aiConfig?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim() || "";

    const sceneHash = crypto
      .createHash("sha256")
      .update(`${body.characterName}::${body.scenePrompt.trim().toLowerCase()}`)
      .digest("hex");

    const anchor = body.visualAnchor
      ? {
          id: body.visualAnchor.id || "anchor",
          characterId: body.visualAnchor.characterId || "char",
          stylePrompt:
            body.visualAnchor.stylePrompt ||
            "photorealistic 35mm cinema photography, modern 2026 real-world setting",
          physicalTraits: body.visualAnchor.physicalTraits || "",
          wardrobe: body.visualAnchor.wardrobe || "",
          lightingPalette:
            body.visualAnchor.lightingPalette || "moody modern ambient lighting",
          negativePrompt:
            body.visualAnchor.negativePrompt || "cartoon, anime, painting, watermark, text",
          referenceImageUrl: body.visualAnchor.referenceImageUrl ?? null,
          seed: body.visualAnchor.seed ?? null,
        }
      : null;

    // 1. Try OpenAI-compatible image provider if explicitly selected
    if (providerType === "openai-compatible") {
      const baseUrl = body.aiConfig?.imageBaseUrl?.trim() || process.env.IMAGE_BASE_URL?.trim();
      if (baseUrl) {
        const provider = new OpenAICompatibleImageProvider(
          baseUrl,
          body.aiConfig?.imageApiKey?.trim() || process.env.IMAGE_API_KEY?.trim() || "",
          body.aiConfig?.imageModel?.trim() || process.env.IMAGE_MODEL?.trim() || "dall-e-3"
        );
        const generated = await provider.generateScene({
          characterName: body.characterName,
          scenePrompt: body.scenePrompt,
          sceneHash,
          priorScenePrompt: body.priorScenePrompt ?? null,
          visualAnchor: anchor,
        });
        const dataUrl = `data:${generated.contentType};base64,${generated.buffer.toString("base64")}`;
        return NextResponse.json({
          imageUrl: dataUrl,
          sceneHash,
          provider: generated.provider,
        });
      }
    }

    // 2. Try native Google Gemini image generation first (works when billing is enabled)
    if (apiKey) {
      try {
        const model =
          body.aiConfig?.geminiImageModel?.trim() ||
          process.env.GEMINI_IMAGE_MODEL?.trim() ||
          "gemini-3.1-flash-image";
        const provider = new GeminiImageProvider(apiKey, model);
        const generated = await provider.generateScene({
          characterName: body.characterName,
          scenePrompt: body.scenePrompt,
          sceneHash,
          priorScenePrompt: body.priorScenePrompt ?? null,
          visualAnchor: anchor,
        });
        const dataUrl = `data:${generated.contentType};base64,${generated.buffer.toString("base64")}`;
        return NextResponse.json({
          imageUrl: dataUrl,
          sceneHash,
          provider: generated.provider,
        });
      } catch {
        // Free-tier Gemini keys have image quota = 0 (429); fall through seamlessly
      }
    }

    // 3. Free-tier fallback: Refine prompt with live Gemini text AI + render photorealistic 16:9 AI JPEG
    const chatModel =
      body.aiConfig?.geminiModel?.trim() ||
      process.env.GEMINI_MODEL?.trim() ||
      "gemini-3.5-flash-lite";
    const refinedPrompt = await refinePromptWithGeminiText(
      apiKey,
      chatModel,
      body.scenePrompt,
      body.characterName,
      anchor?.stylePrompt
    );

    const seed = Number.parseInt(sceneHash.slice(0, 7), 16) % 999999;
    const finalPrompt = `${refinedPrompt}, photorealistic 35mm cinema still, ultra realistic, natural lighting, no text`;
    const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
      finalPrompt
    )}?width=1280&height=720&nologo=true&seed=${seed}`;

    // Warm the image URL cleanly with a quick HEAD/GET check
    await fetch(imageUrl, { method: "HEAD" }).catch(() => {});

    return NextResponse.json({
      imageUrl,
      sceneHash,
      provider: apiKey ? `gemini-prompt + photoreal-ai` : "photoreal-ai",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Image generation failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

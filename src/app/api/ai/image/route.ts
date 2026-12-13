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
      geminiImageModel: z.string().optional(),
      imageBaseUrl: z.string().optional(),
      imageApiKey: z.string().optional(),
      imageModel: z.string().optional(),
    })
    .optional(),
});

export async function POST(req: Request) {
  try {
    const body = aiImageSchema.parse(await req.json());
    const providerType = body.aiConfig?.imageProvider || "gemini";

    let provider;
    if (providerType === "openai-compatible") {
      const baseUrl = body.aiConfig?.imageBaseUrl?.trim() || process.env.IMAGE_BASE_URL?.trim();
      if (!baseUrl) {
        return NextResponse.json(
          { error: "Configure your OpenAI-compatible image endpoint in Admin & Stats." },
          { status: 400 }
        );
      }
      provider = new OpenAICompatibleImageProvider(
        baseUrl,
        body.aiConfig?.imageApiKey?.trim() || process.env.IMAGE_API_KEY?.trim() || "",
        body.aiConfig?.imageModel?.trim() || process.env.IMAGE_MODEL?.trim() || "dall-e-3"
      );
    } else {
      const apiKey = body.aiConfig?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return NextResponse.json(
          { error: "Paste your Google Gemini API key in Admin & Stats to generate scenes and wallpapers." },
          { status: 400 }
        );
      }
      const model =
        body.aiConfig?.geminiImageModel?.trim() ||
        process.env.GEMINI_IMAGE_MODEL?.trim() ||
        "gemini-3.1-flash-image";
      provider = new GeminiImageProvider(apiKey, model);
    }

    const sceneHash = crypto
      .createHash("sha256")
      .update(`${body.characterName}::${body.scenePrompt.trim().toLowerCase()}`)
      .digest("hex");

    const generated = await provider.generateScene({
      characterName: body.characterName,
      scenePrompt: body.scenePrompt,
      sceneHash,
      priorScenePrompt: body.priorScenePrompt ?? null,
      visualAnchor: body.visualAnchor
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
        : null,
    });

    const dataUrl = `data:${generated.contentType};base64,${generated.buffer.toString("base64")}`;

    return NextResponse.json({
      imageUrl: dataUrl,
      sceneHash,
      provider: generated.provider,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Image generation failed";
    const status = msg.includes("429") || msg.toLowerCase().includes("quota") ? 429 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { GeminiImageProvider, OpenAICompatibleImageProvider } from "@/lib/image/providers";

const aiImageSchema = z.object({
  characterName: z.string().optional().default("Character"),
  scenePrompt: z.string().min(3).max(12000),
  aspect: z.enum(["square", "portrait", "wide"]).optional().default("wide"),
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
  anchor?: {
    stylePrompt?: string;
    physicalTraits?: string;
    wardrobe?: string;
    lightingPalette?: string;
  } | null
): Promise<string> {
  const personContext = [
    characterName && characterName !== "Environment" ? `Subject: ${characterName}` : "",
    anchor?.physicalTraits ? `Appearance: ${anchor.physicalTraits}` : "",
    anchor?.wardrobe ? `Wearing: ${anchor.wardrobe}` : "",
  ]
    .filter(Boolean)
    .join(". ");

  const fallback = [personContext, rawPrompt].filter(Boolean).join(", ");
  if (!apiKey) return fallback;

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model || "gemini-3.5-flash-lite"
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const includePersonInstruction =
      personContext.length > 0
        ? `Clearly show the person (${personContext}) visibly in the scene with realistic face, expression, and body language.`
        : "";

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `Rewrite this into one concise, authentic real-life photography prompt (max 45 words) of a REAL HUMAN in a REAL EVERYDAY PLACE—candid unedited DSLR/phone photo look, real skin pores, natural clothing creases, genuine real-world background, natural lighting, NO CGI, NO 3D render, NO airbrushed glamour, NO text, NO watermarks. ${includePersonInstruction} Scene: ${rawPrompt}`,
              },
            ],
          },
        ],
        generationConfig: { temperature: 0.5, maxOutputTokens: 95 },
      }),
    });
    if (!res.ok) return fallback;
    const data = await res.json();
    const refined = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return refined && refined.length > 8 ? refined.replace(/\n+/g, " ").slice(0, 280) : fallback;
  } catch {
    return fallback;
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
          aspect: body.aspect,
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
          aspect: body.aspect,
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
      anchor
    );

    const seed = Number.parseInt(sceneHash.slice(0, 7), 16) % 999999;
    const isSquare = body.aspect === "square";
    const isPortrait = body.aspect === "portrait";
    const width = isSquare ? 768 : isPortrait ? 900 : 1280;
    const height = isSquare ? 768 : isPortrait ? 1200 : 720;
    const finalPrompt = isSquare
      ? `${refinedPrompt}, candid unedited real-life portrait photograph of a real human, natural skin pores and imperfections, shot on 50mm lens, authentic real-world background, natural lighting, not CGI, not 3D, not airbrushed, no text`
      : isPortrait
      ? `${refinedPrompt}, candid unedited real-life photograph of a real human in a real physical place, subject centered for mobile and desktop wallpaper, raw natural skin texture, real ambient daylight or indoor light, shot on 35mm camera, not CGI, not 3D, not airbrushed, no text`
      : `${refinedPrompt}, candid unedited real-life photograph of a real human in a real physical place, natural lighting, shot on 35mm DSLR, not CGI, not 3D, not airbrushed, no text`;
    const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
      finalPrompt
    )}?width=${width}&height=${height}&nologo=true&seed=${seed}`;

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

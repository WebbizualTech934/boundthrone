import { NextResponse } from "next/server";
import { z } from "zod";
import { emitWorkspaceEvent } from "@/lib/events/bus";
import { getMaskedRuntimeConfig, saveRuntimeConfig } from "@/lib/runtime-config";

const updateConfigSchema = z.object({
  llmProvider: z.enum(["mock", "gemini", "openai-compatible"]).optional(),
  geminiApiKey: z.string().optional(),
  geminiModel: z.string().min(1).max(120).optional(),
  llmBaseUrl: z.string().max(300).optional(),
  llmApiKey: z.string().optional(),
  llmModel: z.string().min(1).max(120).optional(),
  imageProvider: z.enum(["mock", "gemini", "openai-compatible"]).optional(),
  geminiImageModel: z.string().min(1).max(120).optional(),
  imageBaseUrl: z.string().max(300).optional(),
  imageApiKey: z.string().optional(),
  imageModel: z.string().min(1).max(120).optional(),
});

export async function GET() {
  return NextResponse.json({ config: getMaskedRuntimeConfig() });
}

export async function PATCH(req: Request) {
  try {
    const body = updateConfigSchema.parse(await req.json());
    const patch: Record<string, string> = {};

    if (body.llmProvider !== undefined) patch.llmProvider = body.llmProvider;
    if (body.geminiApiKey !== undefined && body.geminiApiKey.trim() !== "") {
      patch.geminiApiKey = body.geminiApiKey.trim();
    }
    if (body.geminiModel !== undefined) patch.geminiModel = body.geminiModel.trim();
    if (body.llmBaseUrl !== undefined) patch.llmBaseUrl = body.llmBaseUrl.trim();
    if (body.llmApiKey !== undefined && body.llmApiKey.trim() !== "") {
      patch.llmApiKey = body.llmApiKey.trim();
    }
    if (body.llmModel !== undefined) patch.llmModel = body.llmModel.trim();
    if (body.imageProvider !== undefined) patch.imageProvider = body.imageProvider;
    if (body.geminiImageModel !== undefined) {
      patch.geminiImageModel = body.geminiImageModel.trim();
    }
    if (body.imageBaseUrl !== undefined) patch.imageBaseUrl = body.imageBaseUrl.trim();
    if (body.imageApiKey !== undefined && body.imageApiKey.trim() !== "") {
      patch.imageApiKey = body.imageApiKey.trim();
    }
    if (body.imageModel !== undefined) patch.imageModel = body.imageModel.trim();

    saveRuntimeConfig(patch);
    emitWorkspaceEvent("config_updated");
    emitWorkspaceEvent("stats_updated");

    return NextResponse.json({
      saved: true,
      config: getMaskedRuntimeConfig(),
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid configuration", details: err.flatten() },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Failed to save configuration" }, { status: 500 });
  }
}

import crypto from "node:crypto";
import { getRuntimeConfig } from "@/lib/runtime-config";
import { SerializedVisualAnchor } from "@/lib/types";
import {
  GeminiImageProvider,
  MockSceneProvider,
  OpenAICompatibleImageProvider,
} from "./providers";
import { ImageProvider } from "./types";

export function getImageProvider(): ImageProvider {
  const cfg = getRuntimeConfig();

  if (cfg.imageProvider === "gemini" && cfg.geminiApiKey) {
    return new GeminiImageProvider(cfg.geminiApiKey, cfg.geminiImageModel);
  }

  if (cfg.imageProvider === "openai-compatible" && cfg.imageBaseUrl) {
    return new OpenAICompatibleImageProvider(
      cfg.imageBaseUrl,
      cfg.imageApiKey,
      cfg.imageModel
    );
  }

  return new MockSceneProvider();
}

export function computeSceneHash(
  characterId: string,
  scenePrompt: string,
  visualAnchor?: SerializedVisualAnchor | null
): string {
  const normalized = scenePrompt.trim().toLowerCase().replace(/\s+/g, " ");
  const anchorKey = visualAnchor
    ? `${visualAnchor.stylePrompt}|${visualAnchor.physicalTraits}|${visualAnchor.wardrobe}|${visualAnchor.lightingPalette}`
    : "";
  return crypto
    .createHash("sha256")
    .update(`${characterId}::${normalized}::${anchorKey}`)
    .digest("hex");
}

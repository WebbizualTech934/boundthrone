import { getRuntimeConfig } from "@/lib/runtime-config";
import { GeminiProvider } from "./gemini";
import { MockDarkFantasyProvider } from "./mock";
import { OpenAICompatibleProvider } from "./openai-compatible";
import { LLMProvider } from "./types";

export function getLLMProvider(): LLMProvider {
  const cfg = getRuntimeConfig();

  if (cfg.llmProvider === "gemini" && cfg.geminiApiKey) {
    return new GeminiProvider(cfg.geminiApiKey, cfg.geminiModel);
  }

  if (cfg.llmProvider === "openai-compatible" && cfg.llmBaseUrl) {
    return new OpenAICompatibleProvider(cfg.llmBaseUrl, cfg.llmApiKey, cfg.llmModel);
  }

  return new MockDarkFantasyProvider();
}

export function getLLMProviderStatus() {
  const cfg = getRuntimeConfig();
  const active = getLLMProvider();
  return {
    configured: cfg.llmProvider,
    activeProvider: active.name,
    activeModel: active.model,
    hasGeminiKey: Boolean(cfg.geminiApiKey),
    hasOpenAICompatibleUrl: Boolean(cfg.llmBaseUrl),
  };
}

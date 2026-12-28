import { GeminiProvider } from "./gemini";
import { OpenAICompatibleProvider } from "./openai-compatible";
import { LLMProvider, LLMStreamEvent, LLMStreamParams } from "./types";

export interface IncomingAIConfig {
  provider?: "gemini" | "openai-compatible";
  geminiApiKey?: string;
  geminiModel?: string;
  llmBaseUrl?: string;
  llmApiKey?: string;
  llmModel?: string;
  groqApiKey?: string;
}

/**
 * Resolves an ordered failover chain of chat LLM providers:
 * 1. User's configured primary (OpenRouter DeepSeek V3 Free by default)
 * 2. Automatic OpenRouter Hermes 3 405B Free failover if DeepSeek Free rate-limits
 * 3. Automatic Groq Llama 3.3 70B Free failover if OpenRouter is busy/unavailable
 */
export function resolveChatProviders(cfg?: IncomingAIConfig): LLMProvider[] {
  const providers: LLMProvider[] = [];
  const providerType =
    cfg?.provider ||
    (process.env.LLM_PROVIDER === "gemini" ? "gemini" : "openai-compatible");

  const openRouterKey =
    (cfg?.llmBaseUrl?.includes("openrouter.ai") ? cfg?.llmApiKey?.trim() : "") ||
    (cfg?.llmApiKey?.trim()?.startsWith("sk-or-") ? cfg.llmApiKey.trim() : "") ||
    process.env.OPENROUTER_API_KEY?.trim() ||
    "";

  const groqKey =
    cfg?.groqApiKey?.trim() ||
    (cfg?.llmApiKey?.trim()?.startsWith("gsk_") ? cfg.llmApiKey.trim() : "") ||
    process.env.GROQ_API_KEY?.trim() ||
    "";

  if (providerType === "gemini") {
    const apiKey = cfg?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
    if (apiKey) {
      providers.push(
        new GeminiProvider(
          apiKey,
          cfg?.geminiModel?.trim() || process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite"
        )
      );
    }
    return providers;
  }

  const baseUrl =
    cfg?.llmBaseUrl?.trim() ||
    process.env.LLM_BASE_URL?.trim() ||
    (openRouterKey
      ? "https://openrouter.ai/api/v1"
      : groqKey
      ? "https://api.groq.com/openai/v1"
      : "");

  const primaryKey =
    cfg?.llmApiKey?.trim() ||
    (baseUrl.includes("groq.com") ? groqKey : openRouterKey) ||
    process.env.LLM_API_KEY?.trim() ||
    "";

  const primaryModel =
    cfg?.llmModel?.trim() ||
    process.env.LLM_MODEL?.trim() ||
    (baseUrl.includes("groq.com")
      ? "llama-3.3-70b-versatile"
      : "deepseek/deepseek-chat-v3-0324:free");

  if (baseUrl && (primaryKey || baseUrl.includes("localhost") || baseUrl.includes("127.0.0.1"))) {
    providers.push(new OpenAICompatibleProvider(baseUrl, primaryKey, primaryModel));
  }

  // Failover 1: If primary is OpenRouter DeepSeek, add Hermes 3 405B Free as instant backup
  if (openRouterKey && primaryModel !== "nousresearch/hermes-3-llama-3.1-405b:free") {
    providers.push(
      new OpenAICompatibleProvider(
        "https://openrouter.ai/api/v1",
        openRouterKey,
        "nousresearch/hermes-3-llama-3.1-405b:free"
      )
    );
  }

  // Failover 2: Always add Groq Llama 3.3 70B if a Groq key is configured and wasn't already primary
  if (groqKey && !(baseUrl.includes("groq.com") && primaryModel === "llama-3.3-70b-versatile")) {
    providers.push(
      new OpenAICompatibleProvider(
        "https://api.groq.com/openai/v1",
        groqKey,
        "llama-3.3-70b-versatile"
      )
    );
  }

  // Final fallback: Gemini if configured
  const geminiKey = cfg?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (providers.length === 0 && geminiKey) {
    providers.push(
      new GeminiProvider(
        geminiKey,
        cfg?.geminiModel?.trim() || process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite"
      )
    );
  }

  return providers;
}

/**
 * Streams chat across the failover chain: if the first provider returns a 429 or error
 * before emitting any text, automatically fails over to the next provider seamlessly.
 */
export async function* streamWithFailover(
  providers: LLMProvider[],
  params: LLMStreamParams
): AsyncIterable<LLMStreamEvent & { activeModel?: string; activeProvider?: string }> {
  let lastError: LLMStreamEvent | null = null;

  for (let i = 0; i < providers.length; i++) {
    const provider = providers[i];
    let emittedAnyDelta = false;
    let failedBeforeDelta = false;

    for await (const ev of provider.streamChat(params)) {
      if (ev.type === "delta") {
        emittedAnyDelta = true;
        yield { ...ev, activeModel: provider.model, activeProvider: provider.name };
      } else if (ev.type === "done") {
        yield { ...ev, activeModel: provider.model, activeProvider: provider.name };
        return;
      } else if (ev.type === "refusal") {
        // If refused before output and another provider is available, fail over!
        if (!emittedAnyDelta && i < providers.length - 1) {
          lastError = ev;
          failedBeforeDelta = true;
          break;
        }
        yield { ...ev, activeModel: provider.model, activeProvider: provider.name };
        return;
      } else if (ev.type === "rate_limit" || ev.type === "error") {
        if (!emittedAnyDelta && i < providers.length - 1) {
          lastError = ev;
          failedBeforeDelta = true;
          break;
        }
        yield { ...ev, activeModel: provider.model, activeProvider: provider.name };
        return;
      }
    }

    if (!failedBeforeDelta) return;
  }

  if (lastError) {
    yield lastError;
  }
}

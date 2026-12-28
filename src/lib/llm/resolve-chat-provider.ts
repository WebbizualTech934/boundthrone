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

const DEPRECATED_GROQ_MODELS = new Set([
  "llama-3.3-70b-versatile",
  "llama-3.1-70b-versatile",
  "llama3-70b-8192",
]);

const DEPRECATED_OPENROUTER_MODELS = new Set([
  "deepseek/deepseek-chat-v3-0324:free",
  "nousresearch/hermes-3-llama-3.1-405b:free",
  "mistralai/mistral-small-3.1-24b-instruct:free",
  "nvidia/nemotron-3-ultra-550b-a55b:free",
]);

function normalizeModelId(baseUrl: string, model: string): string {
  const m = model.trim();
  if (baseUrl.includes("groq.com") && (!m || DEPRECATED_GROQ_MODELS.has(m))) {
    return "qwen/qwen3.8-27b";
  }
  if (baseUrl.includes("openrouter.ai") && (!m || DEPRECATED_OPENROUTER_MODELS.has(m))) {
    return "z-ai/glm-5.3:free";
  }
  return m || "qwen/qwen3.8-27b";
}

/**
 * Resolves an ordered failover chain of verified live chat LLM providers:
 * 1. User's configured primary (Groq qwen/qwen3.8-27b by default)
 * 2. Automatic Groq failover (qwen/qwen3.8-27b -> openai/gpt-oss-120b)
 * 3. Automatic OpenRouter failover (z-ai/glm-5.3:free -> google/gemma-4-31b-it:free)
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
    (cfg?.llmBaseUrl?.includes("groq.com") ? cfg?.llmApiKey?.trim() : "") ||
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
    (groqKey
      ? "https://api.groq.com/openai/v1"
      : openRouterKey
      ? "https://openrouter.ai/api/v1"
      : "");

  const primaryKey =
    cfg?.llmApiKey?.trim() ||
    (baseUrl.includes("groq.com") ? groqKey : openRouterKey) ||
    process.env.LLM_API_KEY?.trim() ||
    "";

  const rawPrimaryModel =
    cfg?.llmModel?.trim() ||
    process.env.LLM_MODEL?.trim() ||
    (baseUrl.includes("openrouter.ai") ? "z-ai/glm-5.3:free" : "qwen/qwen3.8-27b");

  const primaryModel = normalizeModelId(baseUrl, rawPrimaryModel);

  const seen = new Set<string>();
  const addProvider = (url: string, key: string, model: string) => {
    const k = `${url}::${model}`;
    if (seen.has(k)) return;
    seen.add(k);
    providers.push(new OpenAICompatibleProvider(url, key, model));
  };

  if (baseUrl && (primaryKey || baseUrl.includes("localhost") || baseUrl.includes("127.0.0.1"))) {
    addProvider(baseUrl, primaryKey, primaryModel);
  }

  // Verified live Groq chain (ultra-fast, HTTP 200 verified)
  if (groqKey) {
    addProvider("https://api.groq.com/openai/v1", groqKey, "qwen/qwen3.8-27b");
    addProvider("https://api.groq.com/openai/v1", groqKey, "openai/gpt-oss-120b");
  }

  // Verified live OpenRouter free chain
  if (openRouterKey) {
    addProvider("https://openrouter.ai/api/v1", openRouterKey, "z-ai/glm-5.3:free");
    addProvider("https://openrouter.ai/api/v1", openRouterKey, "google/gemma-4-31b-it:free");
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
 * Streams chat across the failover chain: if the first provider returns a 429, 404, or error
 * before emitting any text, automatically fails over to the next live provider seamlessly.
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

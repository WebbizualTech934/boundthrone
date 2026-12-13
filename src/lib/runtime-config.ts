import fs from "node:fs";
import path from "node:path";

export interface RuntimeConfig {
  llmProvider: "mock" | "gemini" | "openai-compatible";
  geminiApiKey: string;
  geminiModel: string;
  llmBaseUrl: string;
  llmApiKey: string;
  llmModel: string;
  imageProvider: "mock" | "gemini" | "openai-compatible";
  geminiImageModel: string;
  imageBaseUrl: string;
  imageApiKey: string;
  imageModel: string;
}

const isServerless = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL
);

const CONFIG_PATH = isServerless
  ? "/tmp/bound-throne-runtime-config.json"
  : path.join(/*turbopackIgnore: true*/ process.cwd(), ".data", "runtime-config.json");

function envDefaults(): RuntimeConfig {
  return {
    llmProvider: ((process.env.LLM_PROVIDER || "mock").toLowerCase() as RuntimeConfig["llmProvider"]),
    geminiApiKey: process.env.GEMINI_API_KEY || "",
    geminiModel: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    llmBaseUrl: process.env.LLM_BASE_URL || "http://localhost:11434/v1",
    llmApiKey: process.env.LLM_API_KEY || "",
    llmModel: process.env.LLM_MODEL || "llama3.1:8b",
    imageProvider: ((process.env.IMAGE_PROVIDER || "mock").toLowerCase() as RuntimeConfig["imageProvider"]),
    geminiImageModel: process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image",
    imageBaseUrl: process.env.IMAGE_BASE_URL || "",
    imageApiKey: process.env.IMAGE_API_KEY || "",
    imageModel: process.env.IMAGE_MODEL || "dall-e-3",
  };
}

let cachedConfig: RuntimeConfig | null = null;

export function getRuntimeConfig(): RuntimeConfig {
  if (cachedConfig) return cachedConfig;
  const base = envDefaults();
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const raw = fs.readFileSync(CONFIG_PATH, "utf8");
      const parsed = JSON.parse(raw) as Partial<RuntimeConfig>;
      cachedConfig = { ...base, ...parsed };
      return cachedConfig;
    }
  } catch {
    // Fallback to env defaults
  }
  cachedConfig = base;
  return cachedConfig;
}

export function saveRuntimeConfig(patch: Partial<RuntimeConfig>): RuntimeConfig {
  const current = getRuntimeConfig();
  const next: RuntimeConfig = {
    ...current,
    ...patch,
  };
  try {
    const dir = path.dirname(CONFIG_PATH);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2), "utf8");
  } catch {
    // Keep updated config in memory if filesystem is read-only
  }
  cachedConfig = next;
  return next;
}

export function getMaskedRuntimeConfig() {
  const cfg = getRuntimeConfig();
  return {
    llmProvider: cfg.llmProvider,
    geminiModel: cfg.geminiModel,
    hasGeminiApiKey: Boolean(cfg.geminiApiKey.trim()),
    geminiApiKeyHint: cfg.geminiApiKey
      ? `${cfg.geminiApiKey.slice(0, 4)}••••${cfg.geminiApiKey.slice(-4)}`
      : "",
    llmBaseUrl: cfg.llmBaseUrl,
    llmModel: cfg.llmModel,
    hasLlmApiKey: Boolean(cfg.llmApiKey.trim()),
    imageProvider: cfg.imageProvider,
    geminiImageModel: cfg.geminiImageModel,
    imageBaseUrl: cfg.imageBaseUrl,
    imageModel: cfg.imageModel,
    hasImageApiKey: Boolean(cfg.imageApiKey.trim()),
  };
}

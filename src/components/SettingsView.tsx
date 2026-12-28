"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  Check,
  Database,
  Download,
  HardDrive,
  Infinity as InfinityIcon,
  KeyRound,
  MessageSquare,
  RefreshCw,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import {
  ClientAIConfig,
  WorkspaceState,
  computeWorkspaceStats,
} from "@/lib/client/store";

interface SettingsViewProps {
  workspace: WorkspaceState;
  hasServerGeminiKey: boolean;
  cloudBackend: string;
  cloudSynced: boolean;
  onSyncNow: () => Promise<string>;
  onUpdateAiConfig: (next: ClientAIConfig) => void;
  onImportWorkspace: (imported: Partial<WorkspaceState>) => void;
  onResetWorkspace: () => void;
}

interface RPModelPreset {
  id: string;
  label: string;
  badge: string;
  description: string;
  provider: "openai-compatible" | "gemini";
  baseUrl: string;
  model: string;
  keyHint: string;
}

const FREE_RP_PRESETS: RPModelPreset[] = [
  {
    id: "or-deepseek-v3",
    label: "OpenRouter Free — DeepSeek V3",
    badge: "Best Brutal RP",
    description: "Zero-softening psychological warfare, humiliation, worship & gritty fights (English + Tanglish).",
    provider: "openai-compatible",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "deepseek/deepseek-chat-v3-0324:free",
    keyHint: "Free key at openrouter.ai/keys (no credit card)",
  },
  {
    id: "or-hermes-3",
    label: "OpenRouter Free — Hermes 3 405B",
    badge: "Most Unfiltered",
    description: "Zero-polite persona immersion — never lectures, never softens, commits 100% to raw dominance.",
    provider: "openai-compatible",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "nousresearch/hermes-3-llama-3.1-405b:free",
    keyHint: "Free key at openrouter.ai/keys (no credit card)",
  },
  {
    id: "or-mistral-small",
    label: "OpenRouter Free — Mistral Small 3.1",
    badge: "Sharp & Blunt",
    description: "Cold, blunt, fast backup when DeepSeek or Hermes is busy.",
    provider: "openai-compatible",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "mistralai/mistral-small-3.1-24b-instruct:free",
    keyHint: "Free key at openrouter.ai/keys (no credit card)",
  },
  {
    id: "groq-llama-70b",
    label: "Groq Free — Llama 3.3 70B",
    badge: "Instant Speed",
    description: "Instant Character.AI streaming speed with generous free daily quota.",
    provider: "openai-compatible",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "llama-3.3-70b-versatile",
    keyHint: "Free key at console.groq.com/keys (no credit card)",
  },
];

export function SettingsView({
  workspace,
  hasServerGeminiKey,
  cloudBackend,
  cloudSynced,
  onSyncNow,
  onUpdateAiConfig,
  onImportWorkspace,
  onResetWorkspace,
}: SettingsViewProps) {
  const [provider, setProvider] = useState<"gemini" | "openai-compatible">(
    workspace.aiConfig.provider
  );
  const [imageProvider, setImageProvider] = useState<"gemini" | "openai-compatible">(
    workspace.aiConfig.imageProvider
  );
  const [geminiApiKey, setGeminiApiKey] = useState(workspace.aiConfig.geminiApiKey);
  const [geminiModel, setGeminiModel] = useState(
    workspace.aiConfig.geminiModel || "gemini-3.5-flash-lite"
  );
  const [geminiImageModel, setGeminiImageModel] = useState(
    workspace.aiConfig.geminiImageModel || "gemini-3.1-flash-image"
  );
  const [llmBaseUrl, setLlmBaseUrl] = useState(workspace.aiConfig.llmBaseUrl);
  const [llmApiKey, setLlmApiKey] = useState(workspace.aiConfig.llmApiKey);
  const [llmModel, setLlmModel] = useState(workspace.aiConfig.llmModel);
  const [groqApiKey, setGroqApiKey] = useState(workspace.aiConfig.groqApiKey || "");

  const [notice, setNotice] = useState<string | null>(null);
  const [testingLlm, setTestingLlm] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const stats = useMemo(() => computeWorkspaceStats(workspace), [workspace]);

  const isLiveReady =
    provider === "openai-compatible"
      ? Boolean(
          hasServerGeminiKey ||
            (llmBaseUrl.trim() &&
              (llmApiKey.trim() ||
                groqApiKey.trim() ||
                llmBaseUrl.includes("localhost") ||
                llmBaseUrl.includes("127.0.0.1")))
        )
      : Boolean(geminiApiKey.trim() || hasServerGeminiKey);

  function applyFreePreset(preset: RPModelPreset) {
    setProvider(preset.provider);
    setLlmBaseUrl(preset.baseUrl);
    setLlmModel(preset.model);
    setNotice(
      `Preset selected: ${preset.label}. Paste your free API key (${preset.keyHint}) and click Save Live Settings.`
    );
  }

  function buildNextConfig(): ClientAIConfig {
    return {
      ...workspace.aiConfig,
      provider,
      imageProvider,
      geminiApiKey: geminiApiKey.trim(),
      geminiModel: geminiModel.trim() || "gemini-3.5-flash-lite",
      geminiImageModel: geminiImageModel.trim() || "gemini-3.1-flash-image",
      llmBaseUrl: llmBaseUrl.trim(),
      llmApiKey: llmApiKey.trim(),
      llmModel: llmModel.trim() || "deepseek/deepseek-chat-v3-0324:free",
      groqApiKey: groqApiKey.trim(),
    };
  }

  function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    const next = buildNextConfig();
    onUpdateAiConfig(next);
    setNotice("Live AI settings saved! All chats and wallpapers use these settings immediately.");
  }

  async function handleTestConnection() {
    setTestingLlm(true);
    setTestResult(null);
    const cfg = buildNextConfig();
    onUpdateAiConfig(cfg);
    try {
      const res = await fetch("/api/ai/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cfg),
      });
      const data = await res.json();
      setTestResult({
        ok: Boolean(data.ok),
        message: data.ok
          ? `Connected to ${data.provider} (${data.model}) in ${data.latencyMs}ms: "${data.preview}"`
          : data.message || "Connection failed",
      });
    } catch {
      setTestResult({ ok: false, message: "Network error reaching /api/ai/test" });
    } finally {
      setTestingLlm(false);
    }
  }

  function handleExportJson() {
    const exportPayload = {
      schemaVersion: "2.0",
      exportedAt: new Date().toISOString(),
      characters: workspace.characters,
      chats: workspace.chats,
      personas: workspace.personas,
      memories: workspace.memories,
      wallpapers: workspace.wallpapers.filter((w) => !w.isPreset),
      generatedImages: workspace.generatedImages,
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bound-throne-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice("Workspace backup downloaded as JSON.");
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      onImportWorkspace(parsed);
      setNotice("Backup imported into your local workspace.");
    } catch {
      setNotice("Invalid JSON backup file.");
    } finally {
      e.target.value = "";
    }
  }

  return (
    <div className="h-full overflow-y-auto px-4 py-6 pb-24 sm:px-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
          Admin, Live AI &amp; Memory KPIs
        </h1>
        <p className="mt-1 text-sm text-[#a5a1b0]">
          100% live real-time workspace—no demo mode, permanent local browser storage, and
          direct Gemini AI streaming.
        </p>
      </div>

      {/* Status Banner */}
      <div
        className={`mb-6 rounded-2xl border p-5 ${
          isLiveReady
            ? "border-emerald-500/35 bg-gradient-to-r from-emerald-950/40 via-[#14171e] to-[#14141c]"
            : "border-amber-500/35 bg-gradient-to-r from-amber-950/35 via-[#18151d] to-[#14141c]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                isLiveReady
                  ? "bg-emerald-500/15 text-emerald-300"
                  : "bg-amber-500/15 text-amber-300"
              }`}
            >
              <InfinityIcon className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {isLiveReady
                  ? "Live Raw Roleplay AI Connected • Unlimited Local Storage"
                  : "Paste Your Free OpenRouter or Groq API Key Below"}
              </h2>
              <p className="text-sm text-[#d2cedb]">
                {isLiveReady
                  ? "Chat runs on your raw roleplay model with anti-repetition tuning and zero character caps."
                  : "Pick a 100% free roleplay preset below (OpenRouter DeepSeek V3 / Hermes 3 / Groq) — no credit card required."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                setNotice("Syncing across devices...");
                const msg = await onSyncNow();
                setNotice(msg);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/35 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sync Now ({cloudSynced ? cloudBackend : "offline"})
            </button>
            <span
              className={`rounded-full border px-3.5 py-1 text-xs font-semibold ${
                isLiveReady
                  ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                  : "border-amber-400/35 bg-amber-500/15 text-amber-200"
              }`}
            >
              {isLiveReady ? "LIVE" : "KEY NEEDED"}
            </span>
          </div>
        </div>
      </div>

      {notice && (
        <div className="mb-5 rounded-xl border border-[#d4af63]/40 bg-[#d4af63]/10 px-4 py-3 text-sm text-[#f0d8a8]">
          {notice}
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/10 bg-[#14141c] p-4">
          <div className="flex items-center justify-between text-xs text-[#a5a1b0]">
            <span>Characters</span>
            <Users className="h-4 w-4 text-[#d4af63]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {stats.characters}{" "}
            <span className="text-sm font-normal text-emerald-300">/ Unlimited</span>
          </p>
          <p className="mt-1 text-xs text-[#8a8596]">{stats.personas} user profile(s)</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#14141c] p-4">
          <div className="flex items-center justify-between text-xs text-[#a5a1b0]">
            <span>Chats &amp; Messages</span>
            <MessageSquare className="h-4 w-4 text-[#d62d44]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {stats.chats} <span className="text-sm font-normal text-[#a5a1b0]">chats</span>
          </p>
          <p className="mt-1 text-xs text-[#8a8596]">
            {stats.messages} msgs • {stats.swipes} swipes
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#14141c] p-4">
          <div className="flex items-center justify-between text-xs text-[#a5a1b0]">
            <span>Memory &amp; Tokens</span>
            <Activity className="h-4 w-4 text-[#d4af63]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {stats.estimatedTokens.toLocaleString()}{" "}
            <span className="text-sm font-normal text-[#a5a1b0]">tokens</span>
          </p>
          <p className="mt-1 text-xs text-[#8a8596]">
            {stats.activeMemories}/{stats.memories} active memory cards
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#14141c] p-4">
          <div className="flex items-center justify-between text-xs text-[#a5a1b0]">
            <span>Local Storage Used</span>
            <HardDrive className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {stats.storageMb >= 1 ? `${stats.storageMb} MB` : `${stats.storageKb} KB`}
          </p>
          <p className="mt-1 text-xs text-[#8a8596]">
            {stats.wallpapers} wallpapers • {stats.generatedImages} scenes
          </p>
        </div>
      </div>

      {/* Live AI Provider Config */}
      <form
        onSubmit={handleSaveConfig}
        className="mt-6 rounded-2xl border border-[#d4af63]/30 bg-gradient-to-br from-[#191622] to-[#13131b] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
            <KeyRound className="h-4 w-4 text-[#d4af63]" />
            Raw Roleplay AI (OpenRouter / Groq Free) &amp; Image Config
          </h2>
          {hasServerGeminiKey && !geminiApiKey && (
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-200">
              Netlify Image Key Active
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-[#a5a1b0]">
          Tap any 100% free non-polite roleplay preset below (no credit card), paste your free API key, and click Save. Images stay on Gemini / Photoreal AI.
        </p>

        {/* 1-Click Free Raw Roleplay Presets */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {FREE_RP_PRESETS.map((preset) => {
            const selected =
              provider === preset.provider &&
              llmBaseUrl.trim() === preset.baseUrl &&
              llmModel.trim() === preset.model;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyFreePreset(preset)}
                className={`rounded-xl border p-3 text-left transition ${
                  selected
                    ? "border-[#d4af63]/75 bg-[#d4af63]/15"
                    : "border-white/10 bg-[#0e0e15] hover:border-white/25"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">{preset.label}</span>
                  <span className="shrink-0 rounded-full border border-[#d62d44]/50 bg-[#b82235]/20 px-2 py-0.5 text-[10px] font-semibold text-[#ffd5dc]">
                    {preset.badge}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[#a5a1b0]">
                  {preset.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-medium text-[#c9c5d3]">Chat AI Provider</label>
            <select
              value={provider}
              onChange={(e) =>
                setProvider(e.target.value as "gemini" | "openai-compatible")
              }
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white outline-none focus:border-[#d4af63]/50"
            >
              <option value="openai-compatible">OpenRouter Free / Groq Free / DeepSeek (Recommended for Brutal RP)</option>
              <option value="gemini">Google Gemini AI (Fallback)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-[#c9c5d3]">
              Wallpaper &amp; Scene AI Provider
            </label>
            <select
              value={imageProvider}
              onChange={(e) =>
                setImageProvider(e.target.value as "gemini" | "openai-compatible")
              }
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white outline-none focus:border-[#d4af63]/50"
            >
              <option value="gemini">Google Gemini Image / Imagen</option>
              <option value="openai-compatible">OpenAI-Compatible Image API</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-[#c9c5d3]">
              Google Gemini API Key
            </label>
            <input
              type="password"
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              placeholder={
                hasServerGeminiKey
                  ? "Server key active (optional override)"
                  : "Paste your Gemini API key..."
              }
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white placeholder-[#787385] outline-none focus:border-[#d4af63]/50"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-[#c9c5d3]">Gemini Chat Model</label>
            <input
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              placeholder="gemini-3.5-flash-lite"
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white outline-none focus:border-[#d4af63]/50"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-[#c9c5d3]">Gemini Image Model</label>
            <input
              value={geminiImageModel}
              onChange={(e) => setGeminiImageModel(e.target.value)}
              placeholder="gemini-3.1-flash-image"
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white outline-none focus:border-[#d4af63]/50"
            />
          </div>

          {provider === "openai-compatible" && (
            <>
              <div>
                <label className="text-xs font-medium text-[#c9c5d3]">
                  Roleplay API Base URL
                </label>
                <input
                  value={llmBaseUrl}
                  onChange={(e) => setLlmBaseUrl(e.target.value)}
                  placeholder="https://openrouter.ai/api/v1"
                  className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white outline-none focus:border-[#d4af63]/50"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#c9c5d3]">Roleplay Model ID</label>
                <input
                  value={llmModel}
                  onChange={(e) => setLlmModel(e.target.value)}
                  placeholder="deepseek/deepseek-chat-v3-0324:free"
                  className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white outline-none focus:border-[#d4af63]/50"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#c9c5d3]">
                  OpenRouter API Key (Primary — DeepSeek V3 / Hermes 3)
                </label>
                <input
                  type="password"
                  value={llmApiKey}
                  onChange={(e) => setLlmApiKey(e.target.value)}
                  placeholder="sk-or-v1-... (free at openrouter.ai/keys)"
                  className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white placeholder-[#787385] outline-none focus:border-[#d4af63]/50"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#c9c5d3]">
                  Groq API Key (Auto-Failover Backup — Llama 3.3 70B)
                </label>
                <input
                  type="password"
                  value={groqApiKey}
                  onChange={(e) => setGroqApiKey(e.target.value)}
                  placeholder="gsk_... (auto-activates if OpenRouter is busy)"
                  className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white placeholder-[#787385] outline-none focus:border-[#d4af63]/50"
                />
              </div>
            </>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-[#b82235] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#cf283d]"
          >
            <Check className="h-4 w-4" />
            Save Live Settings
          </button>
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testingLlm}
            className="inline-flex items-center gap-2 rounded-xl border border-[#d4af63]/40 bg-[#d4af63]/10 px-4 py-2.5 text-sm font-medium text-[#f0d8a8] hover:bg-[#d4af63]/20 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${testingLlm ? "animate-spin" : ""}`} />
            {testingLlm ? "Testing..." : "Test Live Connection"}
          </button>
        </div>

        {testResult && (
          <div
            className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
              testResult.ok
                ? "border-emerald-500/35 bg-emerald-950/30 text-emerald-200"
                : "border-[#d62d44]/40 bg-[#b82235]/20 text-[#f2b5bd]"
            }`}
          >
            {testResult.message}
          </div>
        )}
      </form>

      {/* Backup & Reset */}
      <div className="mt-6 rounded-2xl border border-white/10 bg-[#14141c] p-5">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
          <Database className="h-4 w-4 text-[#d4af63]" />
          Backup, Import &amp; Clean Reset
        </h2>
        <p className="mt-1 text-sm text-[#a5a1b0]">
          Export all characters, chats, and memories as JSON, import an existing archive, or
          wipe everything back to a fresh empty workspace.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleExportJson}
            className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10"
          >
            <Download className="h-4 w-4" />
            Export JSON Backup
          </button>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#d4af63]/40 bg-[#d4af63]/10 px-4 py-2.5 text-sm font-medium text-[#f0d8a8] hover:bg-[#d4af63]/20">
            <Upload className="h-4 w-4" />
            Import JSON Backup
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportFile}
            />
          </label>

          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-[#d62d44]/35 bg-[#b82235]/15 px-4 py-2.5 text-sm font-medium text-[#f2b5bd] hover:bg-[#b82235]/30"
            >
              <Trash2 className="h-4 w-4" />
              Delete All Characters &amp; Chats
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  onResetWorkspace();
                  setConfirmReset(false);
                  setNotice("All characters, chats, and stats have been cleared.");
                }}
                className="rounded-xl bg-[#b82235] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Confirm Wipe Everything
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="rounded-xl border border-white/15 px-3 py-2.5 text-sm text-[#c9c5d3]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

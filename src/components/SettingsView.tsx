"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  Check,
  Cpu,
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
  LocalArchiveEntry,
  deleteLocalArchive,
  listLocalArchives,
  saveLocalArchive,
} from "@/lib/client/indexeddb";

interface SettingsViewProps {
  onDataImported: () => void;
}

interface AdminStats {
  plan: {
    mode: string;
    characterLimit: string;
    chatLimit: string;
    messageLimit: string;
    memoryLimit: string;
    note: string;
  };
  counts: {
    characters: number;
    chats: number;
    messages: number;
    swipeAlternatives: number;
    memories: number;
    activeMemories: number;
    wallpapers: number;
    generatedImages: number;
    personas: number;
  };
  memory: {
    estimatedTokensStored: number;
    storedTextKb: number;
    databaseSizeKb: number;
    uploadsSizeMb: number;
    freeDiskGb?: number | null;
    serverRamMb: number;
    serverHeapMb: number;
  };
  providers: {
    llmActive: string;
    llmModel: string;
    hasGeminiKey: boolean;
    imageActive: string;
  };
}

export function SettingsView({ onDataImported }: SettingsViewProps) {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [archives, setArchives] = useState<LocalArchiveEntry[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [testingLlm, setTestingLlm] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  // Live Runtime AI Provider Config (no .env restart needed)
  const [llmProvider, setLlmProvider] = useState<"mock" | "gemini" | "openai-compatible">("mock");
  const [imageProvider, setImageProvider] = useState<"mock" | "gemini" | "openai-compatible">("mock");
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [geminiKeyHint, setGeminiKeyHint] = useState("");
  const [geminiModel, setGeminiModel] = useState("gemini-2.5-flash");
  const [llmBaseUrl, setLlmBaseUrl] = useState("http://localhost:11434/v1");
  const [llmModel, setLlmModel] = useState("llama3.1:8b");
  const [savingConfig, setSavingConfig] = useState(false);

  async function refreshStats() {
    const [statsRes, cfgRes] = await Promise.all([
      fetch("/api/admin/stats").catch(() => null),
      fetch("/api/config").catch(() => null),
    ]);
    if (statsRes?.ok) {
      setStats(await statsRes.json());
    }
    if (cfgRes?.ok) {
      const { config } = await cfgRes.json();
      if (config) {
        setLlmProvider(config.llmProvider);
        setImageProvider(config.imageProvider);
        setGeminiKeyHint(config.geminiApiKeyHint || "");
        setGeminiModel(config.geminiModel || "gemini-2.5-flash");
        setLlmBaseUrl(config.llmBaseUrl || "http://localhost:11434/v1");
        setLlmModel(config.llmModel || "llama3.1:8b");
      }
    }
  }

  async function handleSaveRuntimeConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingConfig(true);
    setNotice(null);
    try {
      const res = await fetch("/api/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          llmProvider,
          imageProvider,
          ...(geminiApiKey.trim() ? { geminiApiKey: geminiApiKey.trim() } : {}),
          geminiModel,
          llmBaseUrl,
          llmModel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save AI configuration");
      setGeminiApiKey("");
      setNotice("Live AI configuration saved! Changes apply immediately—no server restart needed.");
      await refreshStats();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to save config");
    } finally {
      setSavingConfig(false);
    }
  }

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      const [statsRes, cfgRes, localArch] = await Promise.all([
        fetch("/api/admin/stats").catch(() => null),
        fetch("/api/config").catch(() => null),
        listLocalArchives(),
      ]);
      if (!active) return;
      setArchives(localArch);
      if (statsRes?.ok) {
        setStats(await statsRes.json());
      }
      if (cfgRes?.ok) {
        const { config } = await cfgRes.json();
        if (config) {
          setLlmProvider(config.llmProvider);
          setImageProvider(config.imageProvider);
          setGeminiKeyHint(config.geminiApiKeyHint || "");
          setGeminiModel(config.geminiModel || "gemini-3.5-flash-lite");
          setLlmBaseUrl(config.llmBaseUrl || "http://localhost:11434/v1");
          setLlmModel(config.llmModel || "llama3.1:8b");
        }
      }
    };
    void loadInitial();
    const es = new EventSource("/api/events");
    es.addEventListener("stats_updated", () => {
      void loadInitial();
    });
    return () => {
      active = false;
      es.close();
    };
  }, []);

  async function handleTestConnection() {
    setTestingLlm(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/status/test", { method: "POST" });
      const data = await res.json();
      setTestResult({
        ok: Boolean(data.ok),
        message: data.ok
          ? `${data.provider} (${data.model}) responded in ${data.latencyMs}ms: "${data.preview}"`
          : data.message || "Provider connection failed",
      });
    } catch {
      setTestResult({ ok: false, message: "Network error reaching /api/status/test" });
    } finally {
      setTestingLlm(false);
    }
  }

  async function handleExportJson() {
    setBusy(true);
    try {
      const res = await fetch("/api/export");
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bound-throne-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice("Workspace backup downloaded as JSON.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveIndexedDbSnapshot() {
    setBusy(true);
    try {
      const res = await fetch("/api/export");
      const data = await res.json();
      const entry = await saveLocalArchive(
        `Snapshot (${data.characters?.length || 0} characters, ${data.chats?.length || 0} chats)`,
        data
      );
      setArchives((prev) => [entry, ...prev]);
      setNotice("Snapshot saved locally in browser IndexedDB.");
    } finally {
      setBusy(false);
    }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Import failed");
      setNotice(
        `Imported ${result.importedCharacters} character(s) and ${result.importedChats} chat(s).`
      );
      onDataImported();
      refreshStats();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to import JSON file");
    } finally {
      setBusy(false);
      e.target.value = "";
    }
  }

  async function handleRestoreSnapshot(entry: LocalArchiveEntry) {
    setBusy(true);
    try {
      const res = await fetch("/api/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry.payload),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Restore failed");
      setNotice(
        `Restored ${result.importedCharacters} character(s) and ${result.importedChats} chat(s).`
      );
      onDataImported();
      refreshStats();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto px-4 py-6 pb-24 sm:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Admin Dashboard, Memory &amp; KPIs
          </h1>
          <p className="mt-1 text-sm text-[#a5a1b0]">
            Real-time character capacity, memory &amp; storage telemetry, AI provider health,
            and local backups.
          </p>
        </div>
        <button
          onClick={refreshStats}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#161620] px-3.5 py-2 text-sm text-[#e2dfe8] hover:border-white/25"
        >
          <RefreshCw className="h-4 w-4" /> Refresh KPIs
        </button>
      </div>

      {/* Free & Unlimited Plan Status Banner */}
      <div className="mb-6 rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-emerald-950/40 via-[#14171e] to-[#14141c] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <InfinityIcon className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {stats?.plan.mode || "Local-First • Free & Unlimited"}
              </h2>
              <p className="text-sm text-emerald-200/85">
                {stats?.plan.note ||
                  "Create unlimited characters, unlimited chats, and unlimited memories with zero paywalls."}
              </p>
            </div>
          </div>
          <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-1 text-xs font-semibold text-emerald-200">
            No Character Cap
          </span>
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
            <span>Characters Created</span>
            <Users className="h-4 w-4 text-[#d4af63]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {stats?.counts.characters ?? 0}{" "}
            <span className="text-sm font-normal text-emerald-300">/ Unlimited</span>
          </p>
          <p className="mt-1 text-xs text-[#8a8596]">
            {stats?.counts.personas ?? 0} user profile(s)
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#14141c] p-4">
          <div className="flex items-center justify-between text-xs text-[#a5a1b0]">
            <span>Chats &amp; Turns</span>
            <MessageSquare className="h-4 w-4 text-[#d62d44]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {stats?.counts.chats ?? 0}{" "}
            <span className="text-sm font-normal text-[#a5a1b0]">chats</span>
          </p>
          <p className="mt-1 text-xs text-[#8a8596]">
            {stats?.counts.messages ?? 0} msgs • {stats?.counts.swipeAlternatives ?? 0} swipes
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#14141c] p-4">
          <div className="flex items-center justify-between text-xs text-[#a5a1b0]">
            <span>Memory &amp; Tokens</span>
            <Activity className="h-4 w-4 text-[#d4af63]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {stats?.memory.estimatedTokensStored.toLocaleString() ?? 0}{" "}
            <span className="text-sm font-normal text-[#a5a1b0]">tokens</span>
          </p>
          <p className="mt-1 text-xs text-[#8a8596]">
            {stats?.counts.activeMemories ?? 0}/{stats?.counts.memories ?? 0} active memory cards
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#14141c] p-4">
          <div className="flex items-center justify-between text-xs text-[#a5a1b0]">
            <span>RAM &amp; Disk Storage</span>
            <Cpu className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-white">
            {stats?.memory.serverRamMb ?? 0}{" "}
            <span className="text-sm font-normal text-[#a5a1b0]">MB RAM</span>
          </p>
          <p className="mt-1 text-xs text-[#8a8596]">
            DB: {stats?.memory.databaseSizeKb ?? 0} KB • Media:{" "}
            {stats?.memory.uploadsSizeMb ?? 0} MB
            {stats?.memory.freeDiskGb != null
              ? ` • ${stats.memory.freeDiskGb} GB free`
              : ""}
          </p>
        </div>
      </div>

      {/* Active AI Providers */}
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#14141c] p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium uppercase tracking-wider text-[#a5a1b0]">
              Chat AI Engine
            </p>
            <button
              onClick={handleTestConnection}
              disabled={testingLlm}
              className="rounded-lg border border-[#d4af63]/40 bg-[#d4af63]/15 px-2.5 py-1 text-xs font-medium text-[#f0d8a8] hover:bg-[#d4af63]/25 disabled:opacity-50"
            >
              {testingLlm ? "Testing..." : "Test"}
            </button>
          </div>
          <p className="mt-1.5 font-display text-lg font-bold capitalize text-white">
            {stats?.providers.llmActive || "..."}
          </p>
          <p className="mt-0.5 text-sm text-[#d4af63]">{stats?.providers.llmModel}</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#14141c] p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[#a5a1b0]">
            Gemini AI Image / Wallpaper
          </p>
          <p className="mt-1.5 font-display text-lg font-bold capitalize text-white">
            {stats?.providers.imageActive || "..."}
          </p>
          <p className="mt-0.5 text-sm text-[#a5a1b0]">
            {stats?.providers.hasGeminiKey
              ? "Gemini API key detected"
              : "Set GEMINI_API_KEY in .env for live Gemini AI"}
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#14141c] p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-[#a5a1b0]">
            Wallpapers &amp; Scenes
          </p>
          <p className="mt-1.5 font-display text-lg font-bold text-white">
            {stats?.counts.wallpapers ?? 0} Wallpapers
          </p>
          <p className="mt-0.5 text-sm text-[#a5a1b0]">
            {stats?.counts.generatedImages ?? 0} generated scene frame(s)
          </p>
        </div>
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

      {/* Live In-App Gemini AI & Local LLM Configuration */}
      <form
        onSubmit={handleSaveRuntimeConfig}
        className="mt-6 rounded-2xl border border-[#d4af63]/30 bg-gradient-to-br from-[#191622] to-[#13131b] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
            <KeyRound className="h-4 w-4 text-[#d4af63]" />
            Live AI Engine &amp; Gemini API Setup (Instant — No Restart)
          </h2>
          {geminiKeyHint && (
            <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-200">
              Key Saved: {geminiKeyHint}
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-[#a5a1b0]">
          Switch between free local mode, live Google Gemini AI (chat + photorealistic Imagen
          wallpapers), or local Ollama/LM Studio right here.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-medium text-[#c9c5d3]">Chat AI Provider</label>
            <select
              value={llmProvider}
              onChange={(e) =>
                setLlmProvider(e.target.value as "mock" | "gemini" | "openai-compatible")
              }
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white outline-none focus:border-[#d4af63]/50"
            >
              <option value="mock">Free Local Simulator (No API Key)</option>
              <option value="gemini">Google Gemini AI (Live)</option>
              <option value="openai-compatible">Local Ollama / LM Studio / OpenRouter</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-[#c9c5d3]">
              Wallpaper &amp; Scene Image AI
            </label>
            <select
              value={imageProvider}
              onChange={(e) =>
                setImageProvider(e.target.value as "mock" | "gemini" | "openai-compatible")
              }
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white outline-none focus:border-[#d4af63]/50"
            >
              <option value="mock">Local Instant Fallback (Free)</option>
              <option value="gemini">Google Gemini Imagen (Photorealistic)</option>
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
                geminiKeyHint ? `Saved (${geminiKeyHint}) — paste to replace` : "AIza..."
              }
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white placeholder-[#787385] outline-none focus:border-[#d4af63]/50"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-[#c9c5d3]">Gemini Chat Model</label>
            <input
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              placeholder="gemini-2.5-flash"
              className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white outline-none focus:border-[#d4af63]/50"
            />
          </div>

          {llmProvider === "openai-compatible" && (
            <>
              <div>
                <label className="text-xs font-medium text-[#c9c5d3]">
                  Local / OpenAI-Compatible Base URL
                </label>
                <input
                  value={llmBaseUrl}
                  onChange={(e) => setLlmBaseUrl(e.target.value)}
                  placeholder="http://localhost:11434/v1"
                  className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white outline-none focus:border-[#d4af63]/50"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[#c9c5d3]">Model Name</label>
                <input
                  value={llmModel}
                  onChange={(e) => setLlmModel(e.target.value)}
                  placeholder="llama3.1:8b"
                  className="mt-1.5 w-full rounded-xl border border-white/12 bg-[#0e0e15] px-3 py-2.5 text-sm text-white outline-none focus:border-[#d4af63]/50"
                />
              </div>
            </>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex items-center gap-2 rounded-xl bg-[#b82235] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#cf283d] disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {savingConfig ? "Saving..." : "Save & Apply Live"}
          </button>
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testingLlm}
            className="inline-flex items-center gap-2 rounded-xl border border-[#d4af63]/40 bg-[#d4af63]/10 px-4 py-2.5 text-sm font-medium text-[#f0d8a8] hover:bg-[#d4af63]/20 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${testingLlm ? "animate-spin" : ""}`} />
            {testingLlm ? "Testing Connection..." : "Test Live Connection"}
          </button>
        </div>
      </form>

      {/* Export / Import */}
      <div className="mt-6 rounded-2xl border border-white/10 bg-[#14141c] p-5">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-white">
          <Database className="h-4 w-4 text-[#d4af63]" />
          Local Backup, Export &amp; Import
        </h2>
        <p className="mt-1 text-sm text-[#a5a1b0]">
          Export all characters, profiles, memories, and full chat histories as portable JSON,
          or store snapshots locally in your browser&apos;s IndexedDB.
        </p>

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            onClick={handleExportJson}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-[#b82235] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#cf283d] disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Export Workspace JSON
          </button>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#d4af63]/40 bg-[#d4af63]/10 px-4 py-2.5 text-sm font-medium text-[#f0d8a8] transition hover:bg-[#d4af63]/20">
            <Upload className="h-4 w-4" />
            Import JSON Backup
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={handleImportFile}
            />
          </label>

          <button
            onClick={handleSaveIndexedDbSnapshot}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm text-[#e2dfe8] transition hover:bg-white/10 disabled:opacity-50"
          >
            <HardDrive className="h-4 w-4" />
            Save Browser Snapshot
          </button>
        </div>
      </div>

      {/* IndexedDB Snapshots */}
      <div className="mt-6 rounded-2xl border border-white/10 bg-[#14141c] p-5">
        <h2 className="font-display text-base font-bold text-white">
          Browser IndexedDB Snapshots ({archives.length})
        </h2>
        {archives.length === 0 ? (
          <p className="mt-2 text-sm text-[#a5a1b0]">
            No local snapshots saved yet. Unsent chat drafts are saved automatically.
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            {archives.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between rounded-xl border border-white/8 bg-[#0f0f16] px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-white">{entry.label}</p>
                  <p className="text-xs text-[#8a8596]">
                    Saved {new Date(entry.savedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleRestoreSnapshot(entry)}
                    disabled={busy}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/12 px-3 py-1.5 text-xs text-[#e2dfe8] hover:border-[#d4af63]/45"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Restore
                  </button>
                  <button
                    onClick={async () => {
                      await deleteLocalArchive(entry.id);
                      setArchives((prev) => prev.filter((a) => a.id !== entry.id));
                    }}
                    className="rounded-lg p-1.5 text-[#a5a1b0] hover:text-[#f2b5bd]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

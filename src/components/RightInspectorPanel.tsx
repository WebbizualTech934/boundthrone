"use client";

import { useState } from "react";
import {
  BookOpen,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Plus,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  ClientAIConfig,
  fileToDataUrl,
  generateId,
} from "@/lib/client/store";
import {
  CHAT_STYLE_META,
  ChatStyle,
  ExampleDialogue,
  RoleplayLanguage,
  SerializedCharacter,
  SerializedChat,
  SerializedMemory,
  SerializedPersona,
  ToneControls,
} from "@/lib/types";

interface RightInspectorPanelProps {
  chat: SerializedChat;
  character: SerializedCharacter;
  memories: SerializedMemory[];
  personas: SerializedPersona[];
  aiConfig: ClientAIConfig;
  onClose?: () => void;
  onUpdateChat: (patch: {
    personaId?: string | null;
    memorySummaryOverride?: string | null;
    showWallpaper?: boolean;
    chatStyle?: ChatStyle;
  }) => Promise<void>;
  onUpdateCharacterTone: (toneControls: ToneControls) => Promise<void>;
  onUpdateCharacterLanguage: (language: RoleplayLanguage) => Promise<void>;
  onUpdateCharacterWallpaper: (wallpaperUrl: string | null) => Promise<void>;
  onUpgradeCharacterVoice?: (patch: {
    exampleDialogues: ExampleDialogue[];
    toneControls: ToneControls;
  }) => Promise<void>;
  onMemoriesChange: (memories: SerializedMemory[]) => void;
}

export function RightInspectorPanel({
  chat,
  character,
  memories,
  personas,
  aiConfig,
  onClose,
  onUpdateChat,
  onUpdateCharacterTone,
  onUpdateCharacterLanguage,
  onUpdateCharacterWallpaper,
  onUpgradeCharacterVoice,
  onMemoriesChange,
}: RightInspectorPanelProps) {
  const [tab, setTab] = useState<"lore" | "memory" | "wallpaper">("lore");
  const [tone, setTone] = useState<ToneControls>(character.toneControls);
  const [memorySummary, setMemorySummary] = useState(
    chat.memorySummaryOverride ?? character.memorySummary ?? ""
  );
  const [newMemTitle, setNewMemTitle] = useState("");
  const [newMemContent, setNewMemContent] = useState("");
  const [newMemKeywords, setNewMemKeywords] = useState("");
  const [saving, setSaving] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [wpPrompt, setWpPrompt] = useState("");
  const [uploadingWp, setUploadingWp] = useState(false);
  const [generatingWp, setGeneratingWp] = useState(false);
  const [wpNote, setWpNote] = useState<string | null>(null);
  const [upgradingVoice, setUpgradingVoice] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);

  const showWallpaper = chat.showWallpaper !== false;
  const activeLanguage: RoleplayLanguage = character.language || "english";
  const activeChatStyle: ChatStyle = chat.chatStyle || "natural";

  async function handleRawVoiceUpgrade() {
    if (!onUpgradeCharacterVoice) return;
    setUpgradingVoice(true);
    setVoiceNote(null);
    try {
      const res = await fetch("/api/ai/raw-voice-upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ character, aiConfig }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data?.exampleDialogues)) {
        setVoiceNote(data?.error || "Could not upgrade voice.");
        return;
      }
      setTone(data.toneControls);
      await onUpgradeCharacterVoice({
        exampleDialogues: data.exampleDialogues,
        toneControls: data.toneControls,
      });
      setVoiceNote(
        `Upgraded with ${data.exampleDialogues.length} raw C.AI voice examples!`
      );
    } catch {
      setVoiceNote("Network error upgrading voice.");
    } finally {
      setUpgradingVoice(false);
    }
  }

  async function handleUploadWallpaper(file: File) {
    setUploadingWp(true);
    setWpNote(null);
    try {
      const dataUrl = await fileToDataUrl(file, 1600);
      await onUpdateCharacterWallpaper(dataUrl);
      if (!showWallpaper) await onUpdateChat({ showWallpaper: true });
      setWpNote("Wallpaper updated (full brightness, auto-fit no crop).");
    } catch {
      setWpNote("Failed to upload wallpaper.");
    } finally {
      setUploadingWp(false);
    }
  }

  async function handleGenerateWallpaper() {
    setGeneratingWp(true);
    setWpNote(null);
    try {
      const scenePrompt =
        wpPrompt.trim() ||
        `${character.name}, ${
          character.visualAnchor?.physicalTraits || character.physiqueNotes || character.archetype
        }, standing clearly in their modern 2026 setting`;
      const res = await fetch("/api/ai/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterName: character.name,
          scenePrompt,
          aspect: "wide",
          visualAnchor: character.visualAnchor,
          aiConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.imageUrl) {
        setWpNote(data?.error || "Could not generate wallpaper.");
        return;
      }
      await onUpdateCharacterWallpaper(data.imageUrl);
      if (!showWallpaper) await onUpdateChat({ showWallpaper: true });
      setWpNote("AI wallpaper generated & applied!");
    } catch {
      setWpNote("Network error generating wallpaper.");
    } finally {
      setGeneratingWp(false);
    }
  }

  async function handleSaveTone() {
    setSaving(true);
    try {
      await onUpdateCharacterTone(tone);
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveMemorySummary() {
    setSaving(true);
    try {
      await onUpdateChat({ memorySummaryOverride: memorySummary });
    } finally {
      setSaving(false);
    }
  }

  async function handleAutoSummarize() {
    setSummarizing(true);
    try {
      const lines = (chat.messages || []).map((m) => {
        const speaker = m.role === "user" ? chat.persona?.name || "User" : character.name;
        const text = (m.alternatives[m.activeIndex]?.content || "")
          .replace(/\[scene:[^\]]+\]/gi, "")
          .trim();
        return `${speaker}: ${text}`;
      });
      const res = await fetch("/api/ai/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines, characterName: character.name, aiConfig }),
      });
      const data = await res.json();
      if (res.ok && data.summary) {
        setMemorySummary(data.summary);
        await onUpdateChat({ memorySummaryOverride: data.summary });
      }
    } finally {
      setSummarizing(false);
    }
  }

  async function handleAddMemory(e: React.FormEvent) {
    e.preventDefault();
    if (!newMemTitle.trim() || !newMemContent.trim()) return;
    const created: SerializedMemory = {
      id: generateId("mem"),
      characterId: character.id,
      chatId: chat.id,
      title: newMemTitle.trim(),
      content: newMemContent.trim(),
      category: "lore",
      keywords: newMemKeywords
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean),
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    onMemoriesChange([created, ...memories]);
    setNewMemTitle("");
    setNewMemContent("");
    setNewMemKeywords("");
  }

  async function handleDeleteMemory(id: string) {
    onMemoriesChange(memories.filter((m) => m.id !== id));
  }

  return (
    <aside className="flex h-full w-full flex-col border-l border-white/10 bg-[#110f16]/95 backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate font-display text-base font-bold text-white">
            {character.name}
          </p>
          <p className="truncate text-xs text-[#d4af63]">Character Inspector</p>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#9a91a4] hover:bg-white/10 hover:text-white"
            aria-label="Close inspector"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Tabs: Tone | Memory | Wallpaper */}
      <div className="grid grid-cols-3 border-b border-white/10 bg-[#0d0b11] p-1 text-xs">
        <button
          onClick={() => setTab("lore")}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 transition ${
            tab === "lore"
              ? "bg-[#1e1926] font-medium text-[#e6c989]"
              : "text-[#9a91a4] hover:text-white"
          }`}
        >
          <Sliders className="h-3.5 w-3.5" /> Tone
        </button>
        <button
          onClick={() => setTab("memory")}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 transition ${
            tab === "memory"
              ? "bg-[#1e1926] font-medium text-[#e6c989]"
              : "text-[#9a91a4] hover:text-white"
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" /> Memory
        </button>
        <button
          onClick={() => setTab("wallpaper")}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 transition ${
            tab === "wallpaper"
              ? "bg-[#1e1926] font-medium text-[#e6c989]"
              : "text-[#9a91a4] hover:text-white"
          }`}
        >
          <ImageIcon className="h-3.5 w-3.5" /> Wallpaper
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
        {tab === "lore" && (
          <>
            {/* Active Persona Selector */}
            <div>
              <label className="text-[11px] uppercase tracking-wider text-[#9a91a4]">
                Active Persona
              </label>
              <select
                value={chat.personaId || ""}
                onChange={(e) => onUpdateChat({ personaId: e.target.value || null })}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-xs text-[#ece7df] outline-none"
              >
                <option value="">Default / Anonymous</option>
                {personas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.title ? ` — ${p.title}` : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Chat Style Selector */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#16131d] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9a91a4]">
                Chat Style (C.AI Rhythm)
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {(["short", "natural", "detailed", "brutal"] as ChatStyle[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onUpdateChat({ chatStyle: st })}
                    className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                      activeChatStyle === st
                        ? st === "brutal"
                          ? "border-[#d62d44] bg-[#b82235]/20 text-[#ffd5dc]"
                          : "border-[#c5a059] bg-[#c5a059]/15 text-[#e6c989]"
                        : "border-white/10 text-[#9a91a4] hover:text-white"
                    }`}
                  >
                    {CHAT_STYLE_META[st].label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] leading-snug text-[#8d8699]">
                {CHAT_STYLE_META[activeChatStyle].description}
              </p>
            </div>

            {/* One-Click Raw Voice Upgrade for Previous / Existing Characters */}
            {onUpgradeCharacterVoice && (
              <div className="space-y-2 rounded-xl border border-[#b82235]/30 bg-[#19121a] p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#f2b5bd]">
                    Raw Voice Upgrade
                  </p>
                  <span className="text-[10px] text-[#9a91a4]">
                    {character.exampleDialogues?.length || 0} examples
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-[#b7afbf]">
                  Generate 4 raw, varied-length dialogue examples for this character so replies feel blunt and real without losing lore or chat history.
                </p>
                <button
                  type="button"
                  onClick={handleRawVoiceUpgrade}
                  disabled={upgradingVoice}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#9e1b2a] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#b82234] disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {upgradingVoice ? "Upgrading Voice..." : "Upgrade to Raw C.AI Voice"}
                </button>
                {voiceNote && (
                  <p className="text-[11px] text-[#e6c989]">{voiceNote}</p>
                )}
              </div>
            )}

            {/* Roleplay Language Selector */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#16131d] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9a91a4]">
                Roleplay Language
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateCharacterLanguage("english")}
                  className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                    activeLanguage === "english"
                      ? "border-[#c5a059] bg-[#c5a059]/15 text-[#e6c989]"
                      : "border-white/10 text-[#9a91a4] hover:text-white"
                  }`}
                >
                  Pure English
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateCharacterLanguage("tanglish")}
                  className={`rounded-lg border py-1.5 text-xs font-medium transition ${
                    activeLanguage === "tanglish"
                      ? "border-[#c5a059] bg-[#c5a059]/15 text-[#e6c989]"
                      : "border-white/10 text-[#9a91a4] hover:text-white"
                  }`}
                >
                  Tanglish
                </button>
              </div>
            </div>

            {/* Content Intensity / Tone Controls */}
            <div className="space-y-3 rounded-xl border border-[#c5a059]/20 bg-[#16131d] p-3.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xs font-semibold text-[#e6c989]">
                  Content Intensity &amp; Tone
                </h3>
                <button
                  onClick={handleSaveTone}
                  disabled={saving}
                  className="inline-flex items-center gap-1 rounded-md bg-[#9e1b2a] px-2 py-1 text-[11px] font-medium text-white hover:bg-[#b82234]"
                >
                  <Save className="h-3 w-3" /> Apply
                </button>
              </div>

              <div>
                <div className="flex justify-between text-[#c8c0d0]">
                  <span>Psychological Tension</span>
                  <span className="text-[#c5a059]">{tone.psychologicalTension}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={tone.psychologicalTension}
                  onChange={(e) =>
                    setTone((t) => ({ ...t, psychologicalTension: Number(e.target.value) }))
                  }
                  className="mt-1 w-full accent-[#9e1b2a]"
                />
              </div>

              <div>
                <div className="flex justify-between text-[#c8c0d0]">
                  <span>Visceral Combat Detail</span>
                  <span className="text-[#c5a059]">{tone.visceralCombat}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={tone.visceralCombat}
                  onChange={(e) =>
                    setTone((t) => ({ ...t, visceralCombat: Number(e.target.value) }))
                  }
                  className="mt-1 w-full accent-[#9e1b2a]"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {(["archaic", "sharp", "poetic", "brutal"] as const).map((c) => (
                  <button
                    key={c}
                    onClick={() => setTone((t) => ({ ...t, dialogueCadence: c }))}
                    className={`rounded-lg border py-1 text-[11px] capitalize ${
                      tone.dialogueCadence === c
                        ? "border-[#c5a059] bg-[#c5a059]/15 text-[#e6c989]"
                        : "border-white/10 text-[#9a91a4]"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            {/* Lore & Visual Anchor Summary */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#15121b] p-3.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#a5a1b0]">
                  Background
                </h3>
                <p className="text-sm leading-relaxed text-[#d5d2de]">
                  {character.lore || "No background specified."}
                </p>
            </div>

            {character.visualAnchor && (
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#15121b] p-3.5">
                <h3 className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#c5a059]">
                  <Sparkles className="h-3.5 w-3.5" /> Visual Anchor
                </h3>
                <p className="text-[#b7afbf]">{character.visualAnchor.physicalTraits}</p>
                {character.visualAnchor.wardrobe && (
                  <p className="text-[#9a91a4]">
                    <span className="text-[#d2cad9]">Wardrobe:</span>{" "}
                    {character.visualAnchor.wardrobe}
                  </p>
                )}
                <p className="text-[#9a91a4]">
                  <span className="text-[#d2cad9]">Lighting:</span>{" "}
                  {character.visualAnchor.lightingPalette}
                </p>
              </div>
            )}
          </>
        )}

        {tab === "memory" && (
          <>
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-1">
                <label className="text-[11px] uppercase tracking-wider text-[#9a91a4]">
                  Memory Summary
                </label>
                <div className="flex items-center gap-1">
                  <button
                    onClick={handleAutoSummarize}
                    disabled={summarizing}
                    className="inline-flex items-center gap-1 rounded-md border border-[#c5a059]/30 bg-[#181420] px-2 py-1 text-[11px] text-[#e6c989] hover:bg-[#c5a059]/20 disabled:opacity-50"
                    title="Auto-summarize conversation into memory"
                  >
                    <Sparkles className="h-3 w-3" />
                    {summarizing ? "..." : "Auto"}
                  </button>
                  <button
                    onClick={handleSaveMemorySummary}
                    disabled={saving}
                    className="inline-flex items-center gap-1 rounded-md bg-[#c5a059]/20 px-2 py-1 text-[11px] text-[#e6c989] hover:bg-[#c5a059]/30"
                  >
                    <Save className="h-3 w-3" /> Save
                  </button>
                </div>
              </div>
              <textarea
                rows={4}
                value={memorySummary}
                onChange={(e) => setMemorySummary(e.target.value)}
                placeholder="Summarize vows, wounds, secrets, and standing..."
                className="w-full rounded-xl border border-white/10 bg-[#18141f] p-2.5 text-xs text-[#ece7df] outline-none focus:border-[#c5a059]/45"
              />
            </div>

            <form
              onSubmit={handleAddMemory}
              className="space-y-2 rounded-xl border border-white/10 bg-[#15121b] p-3"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#c5a059]">
                Add Lorebook / Memory Card
              </p>
              <input
                value={newMemTitle}
                onChange={(e) => setNewMemTitle(e.target.value)}
                placeholder="Entry title (e.g. Blood Oath)"
                className="w-full rounded-lg border border-white/10 bg-[#100e15] px-2.5 py-1.5 text-xs text-[#ece7df] outline-none"
              />
              <textarea
                rows={2}
                value={newMemContent}
                onChange={(e) => setNewMemContent(e.target.value)}
                placeholder="World info or key event..."
                className="w-full rounded-lg border border-white/10 bg-[#100e15] px-2.5 py-1.5 text-xs text-[#ece7df] outline-none"
              />
              <input
                value={newMemKeywords}
                onChange={(e) => setNewMemKeywords(e.target.value)}
                placeholder="Trigger keywords (comma-separated, optional)"
                className="w-full rounded-lg border border-white/10 bg-[#100e15] px-2.5 py-1.5 text-xs text-[#ece7df] outline-none"
              />
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-[#9e1b2a] py-1.5 text-xs font-medium text-white hover:bg-[#b82234]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Memory
              </button>
            </form>

            <div className="space-y-2">
              <p className="text-[11px] uppercase tracking-wider text-[#9a91a4]">
                Active Entries ({memories.length})
              </p>
              {memories.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-white/8 bg-[#15121b] p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-[#ece7df]">{m.title}</p>
                      <span className="text-[10px] uppercase tracking-wider text-[#c5a059]">
                        {m.category}
                      </span>
                    </div>
                    <button
                      onClick={() => handleDeleteMemory(m.id)}
                      className="text-[#9a91a4] hover:text-[#e38b96]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-[#b7afbf]">{m.content}</p>
                  {m.keywords.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {m.keywords.map((kw) => (
                        <span
                          key={kw}
                          className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-[#9a91a4]"
                        >
                          #{kw}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {tab === "wallpaper" && (
          <div className="space-y-4">
            {/* Show / Hide Wallpaper Toggle */}
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#16131d] p-3.5">
              <div>
                <p className="font-semibold text-white">Wallpaper Visibility</p>
                <p className="mt-0.5 text-[11px] text-[#9a91a4]">
                  {showWallpaper
                    ? "Visible at full original brightness"
                    : "Hidden — solid dark chat background"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onUpdateChat({ showWallpaper: !showWallpaper })}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  showWallpaper
                    ? "border-[#c5a059]/50 bg-[#c5a059]/15 text-[#f0d8a8]"
                    : "border-white/15 bg-white/5 text-[#b7afbf] hover:text-white"
                }`}
              >
                {showWallpaper ? (
                  <>
                    <Eye className="h-3.5 w-3.5" /> Shown
                  </>
                ) : (
                  <>
                    <EyeOff className="h-3.5 w-3.5" /> Hidden
                  </>
                )}
              </button>
            </div>

            {/* Crisp Full-Brightness Auto-Fit Preview */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#15121b] p-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#c5a059]">
                  {character.name}&apos;s Wallpaper
                </p>
                <span className="text-[10px] text-[#9a91a4]">Auto-fit • No crop</span>
              </div>
              <div className="relative h-40 w-full overflow-hidden rounded-xl border border-white/15 bg-[#0a0a0e]">
                {character.wallpaperUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={character.wallpaperUrl}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 h-full w-full scale-110 object-cover opacity-65 blur-xl"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={character.wallpaperUrl}
                      alt={`${character.name} wallpaper`}
                      className="relative z-10 h-full w-full object-contain object-center opacity-100"
                    />
                  </>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[#756d80]">
                    <ImageIcon className="h-5 w-5" />
                    <span className="text-[11px]">No wallpaper set yet</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#1a1622] px-3 py-2 text-xs font-medium text-[#e6e2ee] transition hover:border-[#c5a059]/45">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingWp ? "Uploading..." : "Upload Image / GIF"}
                  <input
                    type="file"
                    accept="image/*,.gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadWallpaper(f);
                    }}
                  />
                </label>

                {character.wallpaperUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      void onUpdateCharacterWallpaper(null);
                      setWpNote("Wallpaper removed.");
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-400/25 bg-red-500/10 px-3 py-2 text-xs text-red-200 hover:bg-red-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                )}
              </div>
            </div>

            {/* AI Generate Character Wallpaper */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#15121b] p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#c5a059]">
                AI Generate Wallpaper
              </p>
              <textarea
                rows={2}
                value={wpPrompt}
                onChange={(e) => setWpPrompt(e.target.value)}
                placeholder={`Optional scene for ${character.name} (leave blank to use their profile look & setting)...`}
                className="w-full rounded-lg border border-white/10 bg-[#100e15] p-2 text-xs text-white placeholder-[#756d80] outline-none focus:border-[#c5a059]/50"
              />
              <button
                type="button"
                onClick={handleGenerateWallpaper}
                disabled={generatingWp}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#9e1b2a] py-2 text-xs font-semibold text-white transition hover:bg-[#b82235] disabled:opacity-50"
              >
                <Sparkles className={`h-3.5 w-3.5 ${generatingWp ? "animate-spin" : ""}`} />
                {generatingWp ? "Generating..." : "Generate AI Wallpaper"}
              </button>
              {wpNote && <p className="text-[11px] text-[#f0d8a8]">{wpNote}</p>}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}


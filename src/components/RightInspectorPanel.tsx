"use client";

import { useState } from "react";
import {
  BookOpen,
  Image as ImageIcon,
  Plus,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  ClientAIConfig,
  generateId,
} from "@/lib/client/store";
import {
  SerializedCharacter,
  SerializedChat,
  SerializedMemory,
  SerializedPersona,
  SerializedWallpaper,
  ToneControls,
  WallpaperSettings,
} from "@/lib/types";

interface RightInspectorPanelProps {
  chat: SerializedChat;
  character: SerializedCharacter;
  memories: SerializedMemory[];
  wallpapers: SerializedWallpaper[];
  personas: SerializedPersona[];
  aiConfig: ClientAIConfig;
  onClose?: () => void;
  onUpdateChat: (patch: {
    personaId?: string | null;
    wallpaperOverrideId?: string | null;
    wallpaperSettings?: WallpaperSettings;
    memorySummaryOverride?: string | null;
  }) => Promise<void>;
  onUpdateCharacterTone: (toneControls: ToneControls) => Promise<void>;
  onMemoriesChange: (memories: SerializedMemory[]) => void;
}

export function RightInspectorPanel({
  chat,
  character,
  memories,
  wallpapers,
  personas,
  aiConfig,
  onClose,
  onUpdateChat,
  onUpdateCharacterTone,
  onMemoriesChange,
}: RightInspectorPanelProps) {
  const [tab, setTab] = useState<"lore" | "memory" | "backdrop">("lore");
  const [tone, setTone] = useState<ToneControls>(character.toneControls);
  const [memorySummary, setMemorySummary] = useState(
    chat.memorySummaryOverride ?? character.memorySummary ?? ""
  );
  const [wpSettings, setWpSettings] = useState<WallpaperSettings>(chat.wallpaperSettings);
  const [newMemTitle, setNewMemTitle] = useState("");
  const [newMemContent, setNewMemContent] = useState("");
  const [newMemKeywords, setNewMemKeywords] = useState("");
  const [saving, setSaving] = useState(false);
  const [summarizing, setSummarizing] = useState(false);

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

      {/* Tabs */}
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
          onClick={() => setTab("backdrop")}
          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 transition ${
            tab === "backdrop"
              ? "bg-[#1e1926] font-medium text-[#e6c989]"
              : "text-[#9a91a4] hover:text-white"
          }`}
        >
          <ImageIcon className="h-3.5 w-3.5" /> Scene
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

        {tab === "backdrop" && (
          <div className="space-y-4">
            <div>
              <label className="text-[11px] uppercase tracking-wider text-[#9a91a4]">
                Thread Wallpaper Override
              </label>
              <select
                value={chat.wallpaperOverrideId || ""}
                onChange={(e) =>
                  onUpdateChat({ wallpaperOverrideId: e.target.value || null })
                }
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#18141f] px-3 py-2 text-xs text-[#ece7df] outline-none"
              >
                <option value="">Use Character Default</option>
                {wallpapers.map((wp) => (
                  <option key={wp.id} value={wp.id}>
                    {wp.name} ({wp.category})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3 rounded-xl border border-white/10 bg-[#15121b] p-3.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-[#ece7df]">Atmosphere Sliders</span>
                <button
                  onClick={() => onUpdateChat({ wallpaperSettings: wpSettings })}
                  className="rounded-md bg-[#c5a059]/20 px-2 py-1 text-[11px] text-[#e6c989] hover:bg-[#c5a059]/30"
                >
                  Save
                </button>
              </div>
              <div>
                <div className="flex justify-between text-[#b7afbf]">
                  <span>Blur</span>
                  <span className="text-[#c5a059]">{wpSettings.blur}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  value={wpSettings.blur}
                  onChange={(e) => {
                    const next = { ...wpSettings, blur: Number(e.target.value) };
                    setWpSettings(next);
                    onUpdateChat({ wallpaperSettings: next });
                  }}
                  className="w-full accent-[#c5a059]"
                />
              </div>
              <div>
                <div className="flex justify-between text-[#b7afbf]">
                  <span>Dim Overlay</span>
                  <span className="text-[#c5a059]">{wpSettings.dim}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={90}
                  value={wpSettings.dim}
                  onChange={(e) => {
                    const next = { ...wpSettings, dim: Number(e.target.value) };
                    setWpSettings(next);
                    onUpdateChat({ wallpaperSettings: next });
                  }}
                  className="w-full accent-[#9e1b2a]"
                />
              </div>
              <div>
                <div className="flex justify-between text-[#b7afbf]">
                  <span>Vignette</span>
                  <span className="text-[#c5a059]">{wpSettings.vignette}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={wpSettings.vignette}
                  onChange={(e) => {
                    const next = { ...wpSettings, vignette: Number(e.target.value) };
                    setWpSettings(next);
                    onUpdateChat({ wallpaperSettings: next });
                  }}
                  className="w-full accent-[#9e1b2a]"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}


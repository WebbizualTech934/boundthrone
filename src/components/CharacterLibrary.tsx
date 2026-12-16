"use client";

import { useMemo, useState } from "react";
import {
  Copy,
  Eraser,
  Flame,
  MessageSquare,
  MessageSquarePlus,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  User,
} from "lucide-react";
import { SerializedCharacter } from "@/lib/types";

interface CharacterLibraryProps {
  characters: SerializedCharacter[];
  onStartChat: (characterId: string) => void;
  onCreateNewChat: (characterId: string) => void;
  onClearCharacterChat: (characterId: string) => void;
  onViewProfile: (characterId: string) => void;
  onEditCharacter: (character: SerializedCharacter) => void;
  onForkCharacter: (characterId: string) => void;
  onDeleteCharacter: (characterId: string) => void;
  onCreateCharacter: () => void;
  onLoadPresets: () => void;
  onDeleteAllPresets: () => void;
}

export function CharacterLibrary({
  characters,
  onStartChat,
  onCreateNewChat,
  onClearCharacterChat,
  onViewProfile,
  onEditCharacter,
  onForkCharacter,
  onDeleteCharacter,
  onCreateCharacter,
  onLoadPresets,
  onDeleteAllPresets,
}: CharacterLibraryProps) {
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string>("All");
  const [sortBy, setSortBy] = useState<"recent" | "chats" | "name">("recent");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const c of characters) {
      for (const t of c.tags) set.add(t);
    }
    return ["All", ...Array.from(set).slice(0, 14)];
  }, [characters]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = characters.filter((c) => {
      const matchesQ =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.epithet.toLowerCase().includes(q) ||
        c.archetype.toLowerCase().includes(q) ||
        c.lore.toLowerCase().includes(q) ||
        c.tags.some((t) => t.toLowerCase().includes(q));
      const matchesTag = activeTag === "All" || c.tags.includes(activeTag);
      return matchesQ && matchesTag;
    });

    if (sortBy === "chats") {
      return [...list].sort((a, b) => (b._count?.chats ?? 0) - (a._count?.chats ?? 0));
    }
    if (sortBy === "name") {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    return list;
  }, [characters, query, activeTag, sortBy]);

  return (
    <div className="flex h-full flex-col overflow-y-auto px-4 py-6 sm:px-8">
      {/* Illustrated Dark-Fantasy Spotlight Banner */}
      <div className="relative mb-6 overflow-hidden rounded-2xl border border-[#c5a059]/25 bg-[#120f17] p-6 shadow-2xl sm:p-7">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/presets/penthouse-night.jpg"
          alt="City penthouse night backdrop"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#09090d] via-[#0e0e14]/85 to-[#09090d]/35" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/55 px-3 py-1 text-xs font-medium text-[#e6c989] backdrop-blur-sm">
              <Flame className="h-3.5 w-3.5 text-[#d62d44]" />
              Private 2026 AI Workspace • Free &amp; Unlimited
            </div>
            <h1 className="font-display mt-3 text-3xl font-bold text-white sm:text-4xl">
              Bound Throne
            </h1>
            <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-[#d0ccd9]">
              Create realistic modern characters, build high-tension stories, swipe alternate
              replies, and generate photorealistic scenes &amp; wallpapers with Gemini AI.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onCreateCharacter}
              className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#b82235] px-5 py-3 text-sm font-semibold text-white shadow-xl shadow-[#b82235]/30 transition hover:bg-[#cf283d] sm:w-auto"
            >
              <Plus className="h-4 w-4" />
              New Character
            </button>
            <button
              onClick={onLoadPresets}
              className="inline-flex flex-1 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#d4af63]/40 bg-black/50 px-3.5 py-2.5 text-xs font-medium text-[#f0d8a8] backdrop-blur-sm transition hover:bg-[#d4af63]/20 sm:flex-none sm:px-4 sm:py-3 sm:text-sm"
              title="Insert preset characters (Kowsalya, Sangeetha, Sita, Sushmitha)"
            >
              <Sparkles className="h-4 w-4" />
              Load Presets
            </button>
            {characters.some((c) => c.id.startsWith("preset-")) && (
              <button
                onClick={onDeleteAllPresets}
                className="inline-flex flex-1 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#d62d44]/40 bg-black/50 px-3.5 py-2.5 text-xs font-medium text-[#f2b5bd] backdrop-blur-sm transition hover:bg-[#b82235]/25 sm:flex-none sm:py-3 sm:text-sm"
                title="Delete all preset characters"
              >
                <Trash2 className="h-4 w-4" />
                Delete Presets
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Search + Sort + Tag Filters */}
      <div className="mb-5 space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a91a4]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search characters, archetypes, lore, tropes..."
              className="w-full rounded-xl border border-white/10 bg-[#15121b] py-2.5 pl-10 pr-4 text-sm text-[#ece7df] placeholder-[#756d80] outline-none transition focus:border-[#c5a059]/45"
            />
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[#7f778a]">Sort:</span>
            {(
              [
                ["recent", "Recent"],
                ["chats", "Most Chatted"],
                ["name", "A–Z"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                onClick={() => setSortBy(val)}
                className={`rounded-lg border px-2.5 py-1.5 transition ${
                  sortBy === val
                    ? "border-[#c5a059]/50 bg-[#c5a059]/15 text-[#e6c989]"
                    : "border-white/10 bg-[#14111a] text-[#9a91a4] hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {allTags.map((tag) => (
            <button
              key={tag}
              onClick={() => setActiveTag(tag)}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-medium transition ${
                activeTag === tag
                  ? "border-[#c5a059]/60 bg-[#c5a059]/15 text-[#e6c989]"
                  : "border-white/10 bg-[#16131c] text-[#9a91a4] hover:border-white/20 hover:text-[#ece7df]"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Illustrated Portrait Character Grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#12121a]/70 px-6 py-16 text-center">
          <Sparkles className="h-9 w-9 text-[#d4af63]" />
          <p className="mt-3 text-base font-semibold text-white">
            {characters.length === 0
              ? "Your workspace is clean and ready"
              : "No characters match your search"}
          </p>
          <p className="mt-1 max-w-md text-sm text-[#a5a1b0]">
            {characters.length === 0
              ? "Create your first realistic character to start chatting live with Gemini AI."
              : "Clear your search or create a new character."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              onClick={onCreateCharacter}
              className="inline-flex items-center gap-2 rounded-xl bg-[#b82235] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-[#b82235]/25 transition hover:bg-[#cf283d]"
            >
              <Plus className="h-4 w-4" />
              Create Your First Character
            </button>
            <button
              onClick={onLoadPresets}
              className="inline-flex items-center gap-2 rounded-xl border border-[#d4af63]/40 bg-[#d4af63]/10 px-4 py-2.5 text-sm font-medium text-[#f0d8a8] transition hover:bg-[#d4af63]/20"
            >
              <Sparkles className="h-4 w-4" />
              Load Preset Characters
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 pb-20 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((char) => (
            <div
              key={char.id}
              className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#131019] transition duration-200 hover:border-[#c5a059]/40 hover:shadow-2xl hover:shadow-black/60"
            >
              <div>
                {/* Portrait Artwork Header */}
                <div
                  onClick={() => onViewProfile(char.id)}
                  className="relative h-44 cursor-pointer overflow-hidden bg-[#0a080e]"
                >
                  {char.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={char.avatarUrl}
                      alt={char.name}
                      className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[#c5a059]/40">
                      <User className="h-12 w-12" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#131019] via-[#131019]/35 to-transparent" />
                  <div className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-[#c5a059]/30 bg-black/65 px-2.5 py-0.5 text-[10px] font-medium text-[#e6c989] backdrop-blur-sm">
                    <Shield className="h-3 w-3 text-[#c4283d]" />
                    {char.archetype}
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-4 pb-2.5">
                    <h2 className="truncate font-display text-xl font-bold text-white group-hover:text-[#e6c989]">
                      {char.name}
                    </h2>
                    <p className="truncate text-sm text-[#d4af63]">
                      {char.epithet || char.archetype}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2.5">
                  <p className="line-clamp-3 text-sm leading-relaxed text-[#c9c5d3]">
                    {char.lore || "No background added yet."}
                  </p>

                  {/* Tone Mini-Meters */}
                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-white/5 bg-[#0e0c13] px-2.5 py-2 text-[10px]">
                    <div>
                      <div className="flex justify-between text-[#9a91a4]">
                        <span>Psych</span>
                        <span className="text-[#c5a059]">
                          {char.toneControls.psychologicalTension}%
                        </span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-[#9e1b2a]"
                          style={{
                            width: `${char.toneControls.psychologicalTension}%`,
                          }}
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[#9a91a4]">
                        <span>Combat</span>
                        <span className="text-[#c5a059]">
                          {char.toneControls.visceralCombat}%
                        </span>
                      </div>
                      <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-[#c5a059]"
                          style={{ width: `${char.toneControls.visceralCombat}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {char.tags.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {char.tags.slice(0, 4).map((t) => (
                        <span
                          key={t}
                          className="rounded-md border border-white/8 bg-[#1c1824] px-2 py-0.5 text-[11px] text-[#a9a0b3]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="relative flex items-center justify-between gap-1.5 border-t border-white/5 bg-[#0f0d14] px-3.5 py-2.5">
                <button
                  onClick={() => onStartChat(char.id)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#b82235] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#cf283d]"
                >
                  <MessageSquare className="h-4 w-4" />
                  Chat
                </button>
                <button
                  onClick={() => onViewProfile(char.id)}
                  className="rounded-lg border border-white/12 px-3 py-2 text-sm text-[#d5d2de] transition hover:border-[#d4af63]/50 hover:text-white"
                  title="Character Profile"
                >
                  Profile
                </button>
                <button
                  onClick={() => onEditCharacter(char)}
                  className="rounded-lg border border-white/10 p-2 text-[#a5a1b0] transition hover:border-white/25 hover:text-white"
                  title="Edit Character"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() =>
                    setOpenMenuId((prev) => (prev === char.id ? null : char.id))
                  }
                  className="rounded-lg border border-white/10 p-2 text-[#a5a1b0] transition hover:border-[#d4af63]/45 hover:text-white"
                  title="More actions (New Chat, Clear Chat, Delete)"
                >
                  <MoreVertical className="h-4 w-4" />
                </button>

                {openMenuId === char.id && (
                  <div
                    className="absolute bottom-14 right-3 z-30 w-48 overflow-hidden rounded-xl border border-white/15 bg-[#161622] py-1 shadow-2xl"
                    onMouseLeave={() => setOpenMenuId(null)}
                  >
                    <button
                      onClick={() => {
                        setOpenMenuId(null);
                        onCreateNewChat(char.id);
                      }}
                      className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs text-[#eceaf0] hover:bg-white/10"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5 text-[#d4af63]" />
                      New Chat
                    </button>
                    <button
                      onClick={() => {
                        setOpenMenuId(null);
                        onClearCharacterChat(char.id);
                      }}
                      className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs text-[#eceaf0] hover:bg-white/10"
                    >
                      <Eraser className="h-3.5 w-3.5 text-[#d4af63]" />
                      Clear Chat
                    </button>
                    <button
                      onClick={() => {
                        setOpenMenuId(null);
                        onEditCharacter(char);
                      }}
                      className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs text-[#eceaf0] hover:bg-white/10"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[#a5a1b0]" />
                      Edit Character
                    </button>
                    <button
                      onClick={() => {
                        setOpenMenuId(null);
                        onForkCharacter(char.id);
                      }}
                      className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs text-[#eceaf0] hover:bg-white/10"
                    >
                      <Copy className="h-3.5 w-3.5 text-[#a5a1b0]" />
                      Duplicate
                    </button>
                    <div className="my-1 border-t border-white/10" />
                    <button
                      onClick={() => {
                        setOpenMenuId(null);
                        onDeleteCharacter(char.id);
                      }}
                      className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs text-[#f2b5bd] hover:bg-[#b82235]/25"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Character
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

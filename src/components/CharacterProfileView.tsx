"use client";

import {
  ArrowLeft,
  BookOpen,
  Clock,
  Copy,
  Eraser,
  Image as ImageIcon,
  MessageSquare,
  MessageSquarePlus,
  Pencil,
  Shield,
  Trash2,
  User,
} from "lucide-react";
import {
  SerializedCharacter,
  SerializedChat,
  SerializedGeneratedImage,
  SerializedMemory,
  SerializedWallpaper,
} from "@/lib/types";
import { RoleplayText } from "./RoleplayText";

interface CharacterProfileViewProps {
  character: SerializedCharacter | null;
  memories: SerializedMemory[];
  gallery: SerializedGeneratedImage[];
  wallpapers: SerializedWallpaper[];
  characterChats: SerializedChat[];
  onBack: () => void;
  onStartChat: (characterId: string) => void;
  onCreateNewChat: (characterId: string) => void;
  onClearCharacterChat: (characterId: string) => void;
  onResumeChat: (chatId: string) => void;
  onEditCharacter: (character: SerializedCharacter) => void;
  onForkCharacter: (characterId: string) => void;
  onDeleteCharacter: (characterId: string) => void;
  onInspectImage: (image: SerializedGeneratedImage) => void;
}

export function CharacterProfileView({
  character,
  memories,
  gallery,
  wallpapers,
  characterChats,
  onBack,
  onStartChat,
  onCreateNewChat,
  onClearCharacterChat,
  onResumeChat,
  onEditCharacter,
  onForkCharacter,
  onDeleteCharacter,
  onInspectImage,
}: CharacterProfileViewProps) {
  if (!character) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm text-[#9a91a4]">Character not found.</p>
        <button
          onClick={onBack}
          className="mt-3 rounded-lg border border-white/10 px-4 py-2 text-xs text-[#ece7df]"
        >
          Back to Library
        </button>
      </div>
    );
  }

  const heroWallpaper = wallpapers.find((w) => w.id === character.defaultWallpaperId);

  return (
    <div className="h-full overflow-y-auto px-4 py-6 pb-24 sm:px-8">
      <button
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1.5 text-xs text-[#9a91a4] transition hover:text-[#ece7df]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Character Library
      </button>

      {/* Full-Bleed Wallpaper Hero Card */}
      <div className="relative overflow-hidden rounded-2xl border border-[#c5a059]/25 bg-[#120f17] p-6 shadow-2xl">
        {heroWallpaper && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={heroWallpaper.url}
            alt={heroWallpaper.name}
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 blur-[2px]"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0b090f] via-[#120e18]/85 to-[#0b090f]/45" />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="h-32 w-32 shrink-0 overflow-hidden rounded-2xl border border-[#c5a059]/45 bg-[#09080c] shadow-2xl">
            {character.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={character.avatarUrl}
                alt={character.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[#c5a059]">
                <User className="h-10 w-10" />
              </div>
            )}
          </div>

          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#c4283d]/45 bg-[#9e1b2a]/25 px-2.5 py-0.5 text-[11px] font-medium text-[#f2b5bd]">
                <Shield className="h-3 w-3" />
                {character.archetype}
              </span>
              <span className="rounded-full border border-[#c5a059]/35 bg-black/50 px-2.5 py-0.5 text-[11px] text-[#e6c989]">
                Cadence: {character.toneControls.dialogueCadence}
              </span>
              {heroWallpaper && (
                <span className="rounded-full border border-white/10 bg-black/50 px-2.5 py-0.5 text-[11px] text-[#b7afbf]">
                  Backdrop: {heroWallpaper.name}
                </span>
              )}
            </div>
            <h1 className="font-display mt-2 text-2xl font-semibold text-[#f5efe6] sm:text-3xl">
              {character.name}
            </h1>
            {character.epithet && (
              <p className="text-sm text-[#c5a059]">{character.epithet}</p>
            )}

            <div className="mt-3 flex flex-wrap gap-1.5">
              {character.tags.map((t) => (
                <span
                  key={t}
                  className="rounded-md border border-white/10 bg-black/45 px-2.5 py-0.5 text-xs text-[#c8c0d0]"
                >
                  {t}
                </span>
              ))}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                onClick={() => onStartChat(character.id)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#9e1b2a] px-4 py-2 text-xs font-medium text-[#ece7df] shadow-lg shadow-[#9e1b2a]/30 transition hover:bg-[#b82234]"
              >
                <MessageSquare className="h-4 w-4" />
                {characterChats.length > 0 ? "Continue Chat" : "Start Chat"}
              </button>
              <button
                onClick={() => onCreateNewChat(character.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs text-[#e2dfe8] transition hover:bg-white/10"
              >
                <MessageSquarePlus className="h-3.5 w-3.5 text-[#d4af63]" />
                New Chat
              </button>
              {characterChats.length > 0 && (
                <button
                  onClick={() => onClearCharacterChat(character.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs text-[#e2dfe8] transition hover:bg-white/10"
                >
                  <Eraser className="h-3.5 w-3.5 text-[#d4af63]" />
                  Clear Chat
                </button>
              )}
              <button
                onClick={() => onForkCharacter(character.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#c5a059]/35 bg-[#c5a059]/15 px-3.5 py-2 text-xs font-medium text-[#e6c989] transition hover:bg-[#c5a059]/25"
              >
                <Copy className="h-3.5 w-3.5" />
                Fork Character
              </button>
              <button
                onClick={() => onEditCharacter(character)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs text-[#d2cad9] transition hover:bg-white/10"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit in Studio
              </button>
              <button
                onClick={() => onDeleteCharacter(character.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#c4283d]/35 bg-[#9e1b2a]/15 px-3 py-2 text-xs text-[#e38b96] transition hover:bg-[#9e1b2a]/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="rounded-2xl border border-white/10 bg-[#14111a] p-5">
            <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-[#c5a059]">
              Lore &amp; Backstory
            </h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[#d2cad9]">
              {character.lore || "No lore recorded."}
            </p>
          </div>

          {character.greeting && (
            <div className="rounded-2xl border border-white/10 bg-[#14111a] p-5">
              <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-[#c5a059]">
                Opening Scene Preview
              </h2>
              <div className="mt-2.5 rounded-xl border border-white/8 bg-[#0e0c13] p-4 text-sm">
                <RoleplayText
                  content={character.greeting.replace(/\[scene:[^\]]+\]/gi, "").trim()}
                />
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-white/10 bg-[#14111a] p-5">
            <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-[#c5a059]">
              Physique &amp; Visual Anchor
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#d2cad9]">
              {character.physiqueNotes || "No physique notes recorded."}
            </p>
            {character.visualAnchor && (
              <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-white/5 bg-[#0f0d14] p-3 text-xs text-[#9a91a4] sm:grid-cols-2">
                <div>
                  <span className="text-[#c5a059]">Style:</span>{" "}
                  {character.visualAnchor.stylePrompt}
                </div>
                <div>
                  <span className="text-[#c5a059]">Palette:</span>{" "}
                  {character.visualAnchor.lightingPalette}
                </div>
                {character.visualAnchor.wardrobe && (
                  <div className="sm:col-span-2">
                    <span className="text-[#c5a059]">Wardrobe:</span>{" "}
                    {character.visualAnchor.wardrobe}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Past Chronicles, Tone Profile & Pinned Lore */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-[#14111a] p-5">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-wider text-[#c5a059]">
              <Clock className="h-4 w-4" />
              Chronicles ({characterChats.length})
            </h2>
            {characterChats.length === 0 ? (
              <p className="mt-2 text-xs text-[#9a91a4]">No chronicles started yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {characterChats.slice(0, 5).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => onResumeChat(c.id)}
                    className="flex w-full items-center justify-between rounded-xl border border-white/8 bg-[#100e15] px-3 py-2 text-left text-xs transition hover:border-[#c5a059]/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#ece7df]">{c.title}</p>
                      <p className="text-[10px] text-[#756d80]">
                        {c._count?.messages ?? 0} turns •{" "}
                        {new Date(c.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#c5a059]" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#14111a] p-5">
            <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-[#c5a059]">
              Tone Calibration
            </h2>
            <div className="mt-3 space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-[#c8c0d0]">
                  <span>Psychological Tension</span>
                  <span className="text-[#c5a059]">
                    {character.toneControls.psychologicalTension}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#9e1b2a]"
                    style={{ width: `${character.toneControls.psychologicalTension}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[#c8c0d0]">
                  <span>Visceral Combat Detail</span>
                  <span className="text-[#c5a059]">
                    {character.toneControls.visceralCombat}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#c5a059]"
                    style={{ width: `${character.toneControls.visceralCombat}%` }}
                  />
                </div>
              </div>
              <div className="flex justify-between pt-1 text-[#9a91a4]">
                <span>Temperature: {character.temperature.toFixed(2)}</span>
                <span>Verbosity: {Math.round(character.verbosity * 100)}%</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#14111a] p-5">
            <h2 className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-wider text-[#c5a059]">
              <BookOpen className="h-4 w-4" />
              Pinned Lore &amp; Memories ({memories.length})
            </h2>
            {memories.length === 0 ? (
              <p className="mt-2 text-xs text-[#9a91a4]">No lore cards yet.</p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {memories.slice(0, 6).map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-white/8 bg-[#100e15] p-3"
                  >
                    <div className="flex items-center justify-between text-xs font-medium text-[#ece7df]">
                      <span>{m.title}</span>
                      <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] uppercase text-[#c5a059]">
                        {m.category}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#9a91a4]">{m.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Generated In-Between Scenes Gallery */}
      <div className="mt-6 rounded-2xl border border-white/10 bg-[#14111a] p-5">
        <h2 className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-wider text-[#c5a059]">
          <ImageIcon className="h-4 w-4" />
          Generated Scene Gallery ({gallery.length})
        </h2>

        {gallery.length === 0 ? (
          <p className="mt-3 text-xs text-[#9a91a4]">
            No in-between scenes generated yet. Click &ldquo;Scene&rdquo; or &ldquo;Render
            Scene&rdquo; on any chat message to populate this character&apos;s gallery.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((img) => (
              <button
                key={img.id}
                onClick={() => onInspectImage(img)}
                className="group overflow-hidden rounded-xl border border-white/10 bg-[#0d0b11] text-left transition hover:border-[#c5a059]/45"
              >
                <div className="aspect-video w-full overflow-hidden bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.imageUrl}
                    alt={img.scenePrompt}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-3">
                  <p className="line-clamp-2 text-xs text-[#d2cad9]">{img.scenePrompt}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-[#756d80]">
                    {img.provider} • {new Date(img.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

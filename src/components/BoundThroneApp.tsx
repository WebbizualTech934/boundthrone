"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Flame,
  Image as ImageIcon,
  MessageSquare,
  Plus,
  Settings,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  SerializedCharacter,
  SerializedChat,
  SerializedGeneratedImage,
  SerializedMemory,
  SerializedPersona,
  SerializedWallpaper,
  ToneControls,
  WallpaperSettings,
} from "@/lib/types";
import { CharacterLibrary } from "./CharacterLibrary";
import { CharacterProfileView } from "./CharacterProfileView";
import { CharacterStudioModal } from "./CharacterStudioModal";
import { ChatWorkspace } from "./ChatWorkspace";
import { ImageLightbox } from "./ImageLightbox";
import { PersonaManagerView } from "./PersonaManagerView";
import { RightInspectorPanel } from "./RightInspectorPanel";
import { SettingsView } from "./SettingsView";
import { WallpaperManagerView } from "./WallpaperManagerView";

type ActiveView = "library" | "chat" | "profile" | "wallpapers" | "personas" | "settings";

export function BoundThroneApp() {
  const [view, setView] = useState<ActiveView>("library");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showInspector, setShowInspector] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const [characters, setCharacters] = useState<SerializedCharacter[]>([]);
  const [chats, setChats] = useState<SerializedChat[]>([]);
  const [personas, setPersonas] = useState<SerializedPersona[]>([]);
  const [wallpapers, setWallpapers] = useState<SerializedWallpaper[]>([]);

  const [activeChat, setActiveChat] = useState<SerializedChat | null>(null);
  const [activeMemories, setActiveMemories] = useState<SerializedMemory[]>([]);
  const [profileCharacterId, setProfileCharacterId] = useState<string | null>(null);

  const [studioOpen, setStudioOpen] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState<SerializedCharacter | null>(null);
  const [lightboxImage, setLightboxImage] = useState<SerializedGeneratedImage | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);
  const [activeLlmProvider, setActiveLlmProvider] = useState<string>("mock");
  const [loading, setLoading] = useState(true);

  const refreshAll = useCallback(async () => {
    try {
      const [charsRes, chatsRes, personasRes, wpRes, cfgRes] = await Promise.all([
        fetch("/api/characters").then((r) => r.json()),
        fetch("/api/chats").then((r) => r.json()),
        fetch("/api/personas").then((r) => r.json()),
        fetch("/api/wallpapers").then((r) => r.json()),
        fetch("/api/config").then((r) => r.json()).catch(() => ({})),
      ]);
      const loadedChats = (chatsRes.chats || []) as SerializedChat[];
      setCharacters(charsRes.characters || []);
      setChats(loadedChats);
      setPersonas(personasRes.personas || []);
      setWallpapers(wpRes.wallpapers || []);
      try {
        const lastChatId = window.localStorage.getItem("bt_last_chat_id");
        if (lastChatId && loadedChats.some((c) => c.id === lastChatId)) {
          const detailRes = await fetch(`/api/chats/${lastChatId}`);
          const detailData = await detailRes.json();
          if (detailRes.ok && detailData.chat) {
            setActiveChat(detailData.chat);
            setActiveMemories(detailData.memories || []);
            setView("chat");
          }
        }
      } catch {}
      if (cfgRes?.config?.llmProvider) {
        setActiveLlmProvider(
          cfgRes.config.llmProvider === "gemini" && cfgRes.config.hasGeminiApiKey
            ? "gemini"
            : cfgRes.config.llmProvider === "openai-compatible"
            ? "openai-compatible"
            : "mock"
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAll();
    const es = new EventSource("/api/events");
    es.addEventListener("connected", () => setLiveConnected(true));
    es.addEventListener("chat_updated", () => {
      fetch("/api/chats")
        .then((r) => r.json())
        .then((d) => {
          if (d.chats) setChats(d.chats);
        })
        .catch(() => {});
    });
    es.addEventListener("wallpaper_updated", () => {
      fetch("/api/wallpapers")
        .then((r) => r.json())
        .then((d) => {
          if (d.wallpapers) setWallpapers(d.wallpapers);
        })
        .catch(() => {});
    });
    es.addEventListener("config_updated", () => {
      fetch("/api/config")
        .then((r) => r.json())
        .then((d) => {
          if (d?.config) {
            setActiveLlmProvider(
              d.config.llmProvider === "gemini" && d.config.hasGeminiApiKey
                ? "gemini"
                : d.config.llmProvider === "openai-compatible"
                ? "openai-compatible"
                : "mock"
            );
          }
        })
        .catch(() => {});
    });
    es.onerror = () => setLiveConnected(false);
    return () => es.close();
  }, [refreshAll]);

  async function openChat(chatId: string) {
    const res = await fetch(`/api/chats/${chatId}`);
    const data = await res.json();
    if (res.ok && data.chat) {
      setActiveChat(data.chat);
      setActiveMemories(data.memories || []);
      setView("chat");
      setMobileHistoryOpen(false);
      try {
        window.localStorage.setItem("bt_last_chat_id", chatId);
      } catch {}
    }
  }

  // Continue latest existing chat with this character (Character.ai default behavior)
  async function handleContinueOrStartChat(characterId: string) {
    const existing = chats.find((c) => c.characterId === characterId);
    if (existing) {
      await openChat(existing.id);
      return;
    }
    await handleCreateNewChat(characterId);
  }

  // Explicitly create a brand-new chat thread
  async function handleCreateNewChat(characterId: string) {
    const res = await fetch("/api/chats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ characterId }),
    });
    const data = await res.json();
    if (res.ok && data.chat) {
      setChats((prev) => [data.chat, ...prev]);
      await openChat(data.chat.id);
    }
  }

  async function handleDeleteChat(chatId: string) {
    const res = await fetch(`/api/chats/${chatId}`, { method: "DELETE" });
    if (res.ok) {
      setChats((prev) => prev.filter((c) => c.id !== chatId));
      if (activeChat?.id === chatId) {
        setActiveChat(null);
        setView("library");
        try {
          window.localStorage.removeItem("bt_last_chat_id");
        } catch {}
      }
    }
  }

  async function handleForkCharacter(characterId: string) {
    const res = await fetch(`/api/characters/${characterId}/fork`, { method: "POST" });
    const data = await res.json();
    if (res.ok && data.character) {
      setCharacters((prev) => [data.character, ...prev]);
      setProfileCharacterId(data.character.id);
      setView("profile");
    }
  }

  async function handleDeleteCharacter(characterId: string) {
    const res = await fetch(`/api/characters/${characterId}`, { method: "DELETE" });
    if (res.ok) {
      setCharacters((prev) => prev.filter((c) => c.id !== characterId));
      setChats((prev) => prev.filter((c) => c.characterId !== characterId));
      if (activeChat?.characterId === characterId) setActiveChat(null);
      setView("library");
    }
  }

  async function handleUpdateActiveChat(patch: {
    personaId?: string | null;
    wallpaperOverrideId?: string | null;
    wallpaperSettings?: WallpaperSettings;
    memorySummaryOverride?: string | null;
  }) {
    if (!activeChat) return;
    const res = await fetch(`/api/chats/${activeChat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (res.ok && data.chat) {
      setActiveChat(data.chat);
      setChats((prev) => prev.map((c) => (c.id === data.chat.id ? data.chat : c)));
    }
  }

  async function handleUpdateCharacterTone(toneControls: ToneControls) {
    if (!activeChat?.character) return;
    const res = await fetch(`/api/characters/${activeChat.character.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ toneControls }),
    });
    const data = await res.json();
    if (res.ok && data.character) {
      setCharacters((prev) =>
        prev.map((c) => (c.id === data.character.id ? data.character : c))
      );
      setActiveChat((prev) =>
        prev ? { ...prev, character: data.character } : prev
      );
    }
  }

  async function handleUseSceneAsWallpaper(image: SerializedGeneratedImage) {
    const res = await fetch("/api/wallpapers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `Scene: ${image.scenePrompt.slice(0, 32)}`,
        url: image.imageUrl,
        category: "Generated Scene",
        characterId: image.characterId,
      }),
    });
    const data = await res.json();
    if (res.ok && data.wallpaper) {
      setWallpapers((prev) => [data.wallpaper, ...prev]);
      if (activeChat) {
        await handleUpdateActiveChat({ wallpaperOverrideId: data.wallpaper.id });
      }
      setLightboxImage(null);
    }
  }

  const activeCharacter =
    activeChat?.character ||
    characters.find((c) => c.id === activeChat?.characterId) ||
    null;

  const navItems: { id: ActiveView; label: string; icon: typeof Compass }[] = [
    { id: "library", label: "My Characters", icon: Compass },
    { id: "wallpapers", label: "AI Wallpapers", icon: ImageIcon },
    { id: "personas", label: "My Profile", icon: User },
    { id: "settings", label: "Admin & Stats", icon: Settings },
  ];

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-[#09080c] text-[#ece7df]">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden h-full shrink-0 flex-col border-r border-white/10 bg-[#0f0d14] transition-all duration-200 md:flex ${
          sidebarCollapsed ? "w-[68px]" : "w-[272px]"
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-3.5">
          {!sidebarCollapsed && (
            <button
              onClick={() => setView("library")}
              className="flex items-center gap-2 text-left"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#9e1b2a] to-[#560c16] text-[#f3dfb8] shadow-md shadow-[#9e1b2a]/30">
                <Flame className="h-4 w-4" />
              </div>
              <div>
                <p className="font-display text-base font-bold text-white">
                  Bound Throne
                </p>
                <p className="flex items-center gap-1.5 text-xs text-[#a5a1b0]">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${
                      liveConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                    }`}
                  />
                  {liveConnected ? "Real-Time Live" : "Connecting..."}
                </p>
              </div>
            </button>
          )}
          <button
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="rounded-lg p-1.5 text-[#9a91a4] hover:bg-white/10 hover:text-white"
            aria-label="Toggle sidebar"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

        {/* Create Character CTA */}
        <div className="p-3">
          <button
            onClick={() => {
              setEditingCharacter(null);
              setStudioOpen(true);
            }}
            className={`flex w-full items-center justify-center gap-2 rounded-xl bg-[#b82235] py-2.5 text-sm font-semibold text-white shadow-md transition hover:bg-[#cf283d] ${
              sidebarCollapsed ? "px-0" : "px-3"
            }`}
            title="New Character"
          >
            <Plus className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>New Character</span>}
          </button>
        </div>

        {/* Primary Nav */}
        <nav className="space-y-1 px-2.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setView(item.id);
                  try {
                    window.localStorage.removeItem("bt_last_chat_id");
                  } catch {}
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-[#1f1f2b] text-white"
                    : "text-[#a5a1b0] hover:bg-white/5 hover:text-white"
                } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
                title={item.label}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Recent Chats */}
        {!sidebarCollapsed && (
          <div className="mt-4 flex flex-1 flex-col overflow-hidden border-t border-white/10 pt-3">
            <p className="px-4 pb-2 text-xs font-semibold uppercase tracking-wider text-[#827d8f]">
              Recent Chats
            </p>
            <div className="flex-1 space-y-1 overflow-y-auto px-2.5 pb-4">
              {chats.length === 0 ? (
                <p className="px-2 py-3 text-xs text-[#756d80]">No recent chats yet.</p>
              ) : (
                chats.map((c) => {
                  const isCurrent = view === "chat" && activeChat?.id === c.id;
                  return (
                    <div
                      key={c.id}
                      onClick={() => openChat(c.id)}
                      className={`group flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition ${
                        isCurrent
                          ? "border border-[#c5a059]/30 bg-[#1c1726] text-[#ece7df]"
                          : "border border-transparent text-[#b7afbf] hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <MessageSquare className="h-4 w-4 shrink-0 text-[#d4af63]" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {c.character?.name || "Character"}
                          </p>
                          <p className="truncate text-xs text-[#8a8596]">{c.title}</p>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteChat(c.id);
                        }}
                        className="hidden rounded p-1 text-[#9a91a4] hover:text-[#e38b96] group-hover:block"
                        title="Delete chat"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </aside>

      {/* Main Central Workspace */}
      <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {loading ? (
          <div className="flex h-full items-center justify-center text-sm text-[#9a91a4]">
            Awakening Bound Throne...
          </div>
        ) : view === "library" ? (
          <CharacterLibrary
            characters={characters}
            onStartChat={handleContinueOrStartChat}
            onViewProfile={(id) => {
              setProfileCharacterId(id);
              setView("profile");
            }}
            onEditCharacter={(char) => {
              setEditingCharacter(char);
              setStudioOpen(true);
            }}
            onForkCharacter={handleForkCharacter}
            onCreateCharacter={() => {
              setEditingCharacter(null);
              setStudioOpen(true);
            }}
          />
        ) : view === "profile" && profileCharacterId ? (
          <CharacterProfileView
            key={profileCharacterId}
            characterId={profileCharacterId}
            wallpapers={wallpapers}
            characterChats={chats.filter((c) => c.characterId === profileCharacterId)}
            onBack={() => setView("library")}
            onStartChat={handleCreateNewChat}
            onResumeChat={openChat}
            onEditCharacter={(char) => {
              setEditingCharacter(char);
              setStudioOpen(true);
            }}
            onForkCharacter={handleForkCharacter}
            onDeleteCharacter={handleDeleteCharacter}
            onInspectImage={setLightboxImage}
          />
        ) : view === "chat" && activeChat && activeCharacter ? (
          <div className="flex h-full w-full overflow-hidden">
            <div className="min-w-0 flex-1">
              <ChatWorkspace
                key={activeChat.id}
                chat={activeChat}
                character={activeCharacter}
                wallpapers={wallpapers}
                showInspector={showInspector}
                onToggleInspector={() => setShowInspector((v) => !v)}
                onOpenMobileHistory={() => setMobileHistoryOpen(true)}
                onViewProfile={(id) => {
                  setProfileCharacterId(id);
                  setView("profile");
                }}
                onChatUpdated={(updated) => {
                  setActiveChat(updated);
                  setChats((prev) =>
                    prev.map((c) => (c.id === updated.id ? { ...c, ...updated } : c))
                  );
                }}
                onBranchCreated={(branched) => {
                  setChats((prev) => [branched, ...prev]);
                  setActiveChat(branched);
                }}
                onInspectImage={setLightboxImage}
                onUseSceneAsWallpaper={handleUseSceneAsWallpaper}
                activeLlmProvider={activeLlmProvider}
                onOpenAiSetup={() => setView("settings")}
                onStartNewChat={() => handleCreateNewChat(activeCharacter.id)}
              />
            </div>

            {/* Desktop Optional Right Inspector */}
            {showInspector && (
              <div className="hidden h-full w-[320px] shrink-0 lg:block">
                <RightInspectorPanel
                  chat={activeChat}
                  character={activeCharacter}
                  memories={activeMemories}
                  wallpapers={wallpapers}
                  personas={personas}
                  onClose={() => setShowInspector(false)}
                  onUpdateChat={handleUpdateActiveChat}
                  onUpdateCharacterTone={handleUpdateCharacterTone}
                  onMemoriesChange={setActiveMemories}
                />
              </div>
            )}

            {/* Mobile/Tablet Inspector Slide-Over */}
            {showInspector && (
              <div
                className="fixed inset-0 z-40 flex justify-end bg-black/70 backdrop-blur-sm lg:hidden"
                onClick={() => setShowInspector(false)}
              >
                <div
                  className="h-full w-[88vw] max-w-[340px]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <RightInspectorPanel
                    chat={activeChat}
                    character={activeCharacter}
                    memories={activeMemories}
                    wallpapers={wallpapers}
                    personas={personas}
                    onClose={() => setShowInspector(false)}
                    onUpdateChat={handleUpdateActiveChat}
                    onUpdateCharacterTone={handleUpdateCharacterTone}
                    onMemoriesChange={setActiveMemories}
                  />
                </div>
              </div>
            )}
          </div>
        ) : view === "wallpapers" ? (
          <WallpaperManagerView
            wallpapers={wallpapers}
            characters={characters}
            onWallpapersChange={setWallpapers}
            onAssignToCharacter={async (characterId, wallpaperId) => {
              const res = await fetch(`/api/characters/${characterId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ defaultWallpaperId: wallpaperId }),
              });
              const data = await res.json();
              if (res.ok && data.character) {
                setCharacters((prev) =>
                  prev.map((c) => (c.id === data.character.id ? data.character : c))
                );
              }
            }}
          />
        ) : view === "personas" ? (
          <PersonaManagerView
            personas={personas}
            onPersonasChange={setPersonas}
          />
        ) : (
          <SettingsView onDataImported={refreshAll} />
        )}
      </main>

      {/* Mobile Slide-Over Recent Chats Drawer */}
      {mobileHistoryOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/75 backdrop-blur-sm md:hidden"
          onClick={() => setMobileHistoryOpen(false)}
        >
          <div
            className="flex h-full w-[82vw] max-w-[300px] flex-col border-r border-white/10 bg-[#100e15]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-[#c4283d]" />
                <span className="font-display text-sm font-semibold">Recent Chats</span>
              </div>
              <button
                onClick={() => setMobileHistoryOpen(false)}
                className="rounded-lg p-1 text-[#9a91a4]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {chats.length === 0 ? (
                <p className="p-2 text-xs text-[#756d80]">No recent chats yet.</p>
              ) : (
                chats.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => openChat(c.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs ${
                      activeChat?.id === c.id
                        ? "border border-[#c5a059]/35 bg-[#1c1726] text-white"
                        : "bg-white/5 text-[#c8c0d0]"
                    }`}
                  >
                    <MessageSquare className="h-4 w-4 shrink-0 text-[#c5a059]" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {c.character?.name || "Character"}
                      </p>
                      <p className="truncate text-[10px] text-[#9a91a4]">{c.title}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-white/10 bg-[#0e0c14]/95 px-2 py-2 backdrop-blur-lg md:hidden">
        <button
          onClick={() => setView("library")}
          className={`flex flex-col items-center gap-0.5 text-[10px] ${
            view === "library" || view === "profile" ? "text-[#e6c989]" : "text-[#9a91a4]"
          }`}
        >
          <Compass className="h-5 w-5" />
          <span>Characters</span>
        </button>
        <button
          onClick={() => {
            if (activeChat) setView("chat");
            else setMobileHistoryOpen(true);
          }}
          className={`flex flex-col items-center gap-0.5 text-[10px] ${
            view === "chat" ? "text-[#e6c989]" : "text-[#9a91a4]"
          }`}
        >
          <MessageSquare className="h-5 w-5" />
          <span>Chats</span>
        </button>
        <button
          onClick={() => setView("wallpapers")}
          className={`flex flex-col items-center gap-0.5 text-[10px] ${
            view === "wallpapers" ? "text-[#e6c989]" : "text-[#9a91a4]"
          }`}
        >
          <ImageIcon className="h-5 w-5" />
          <span>Walls</span>
        </button>
        <button
          onClick={() => setView("personas")}
          className={`flex flex-col items-center gap-0.5 text-[10px] ${
            view === "personas" ? "text-[#e6c989]" : "text-[#9a91a4]"
          }`}
        >
          <User className="h-5 w-5" />
          <span>Persona</span>
        </button>
        <button
          onClick={() => setView("settings")}
          className={`flex flex-col items-center gap-0.5 text-[10px] ${
            view === "settings" ? "text-[#e6c989]" : "text-[#9a91a4]"
          }`}
        >
          <Settings className="h-5 w-5" />
          <span>Admin</span>
        </button>
      </nav>

      {/* Character Studio CRUD Modal */}
      {studioOpen && (
        <CharacterStudioModal
          character={editingCharacter}
          wallpapers={wallpapers}
          onClose={() => {
            setStudioOpen(false);
            setEditingCharacter(null);
          }}
          onSaved={(saved) => {
            setCharacters((prev) => {
              const exists = prev.some((c) => c.id === saved.id);
              return exists
                ? prev.map((c) => (c.id === saved.id ? saved : c))
                : [saved, ...prev];
            });
            if (activeChat?.characterId === saved.id) {
              setActiveChat((prev) => (prev ? { ...prev, character: saved } : prev));
            }
            setStudioOpen(false);
            setEditingCharacter(null);
          }}
        />
      )}

      {/* Scene Image Lightbox */}
      <ImageLightbox
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
        onUseAsWallpaper={handleUseSceneAsWallpaper}
      />
    </div>
  );
}


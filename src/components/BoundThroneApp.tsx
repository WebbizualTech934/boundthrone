"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Eraser,
  Eye,
  Flame,
  Image as ImageIcon,
  MessageSquare,
  MoreVertical,
  Pencil,
  Plus,
  Settings,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  ClientAIConfig,
  PRESET_CHARACTERS,
  WorkspaceState,
  createChatRecord,
  createEmptyWorkspace,
  generateId,
  loadWorkspace,
  pullCloudWorkspace,
  pushCloudWorkspace,
  saveWorkspace,
} from "@/lib/client/store";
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
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => createEmptyWorkspace());
  const [hydrated, setHydrated] = useState(false);
  const [hasServerGeminiKey, setHasServerGeminiKey] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [cloudBackend, setCloudBackend] = useState("connecting");

  const [view, setView] = useState<ActiveView>("library");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showInspector, setShowInspector] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [profileCharacterId, setProfileCharacterId] = useState<string | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [editingCharacter, setEditingCharacter] = useState<SerializedCharacter | null>(null);
  const [lightboxImage, setLightboxImage] = useState<SerializedGeneratedImage | null>(null);

  // Long-press / Context menu state for Recent Chats
  const [chatMenuTarget, setChatMenuTarget] = useState<SerializedChat | null>(null);
  const [renameChatDraft, setRenameChatDraft] = useState("");
  const [isRenamingChat, setIsRenamingChat] = useState(false);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  function startChatLongPress(chat: SerializedChat) {
    longPressTriggeredRef.current = false;
    if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      setChatMenuTarget(chat);
      setRenameChatDraft(chat.title);
      setIsRenamingChat(false);
    }, 500);
  }

  function cancelChatLongPress() {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }

  function openChatContextMenu(chat: SerializedChat) {
    setChatMenuTarget(chat);
    setRenameChatDraft(chat.title);
    setIsRenamingChat(false);
  }

  const updateWorkspace = useCallback(
    (updater: (prev: WorkspaceState) => WorkspaceState) => {
      setWorkspace((prev) => {
        const next: WorkspaceState = {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
        void saveWorkspace(next);
        void pushCloudWorkspace(next).then((res) => {
          setCloudBackend(res.backend);
          if (res.ok) setCloudSynced(true);
        });
        return next;
      });
    },
    []
  );

  useEffect(() => {
    let active = true;

    const syncFromCloud = async (localCurrent: WorkspaceState) => {
      const { workspace: cloud, backend } = await pullCloudWorkspace();
      if (!active) return localCurrent;
      setCloudBackend(backend);

      if (cloud) {
        const localTime = localCurrent.updatedAt || "";
        const cloudTime = cloud.updatedAt || "";
        const localHasData =
          localCurrent.characters.length > 0 || localCurrent.chats.length > 0;
        const cloudHasData =
          cloud.characters.length > 0 || cloud.chats.length > 0;

        if ((cloudHasData && !localHasData) || (cloudTime && cloudTime > localTime)) {
          const merged: WorkspaceState = {
            ...cloud,
            aiConfig: {
              ...cloud.aiConfig,
              geminiApiKey:
                cloud.aiConfig.geminiApiKey || localCurrent.aiConfig.geminiApiKey,
            },
          };
          setWorkspace(merged);
          setCloudSynced(true);
          void saveWorkspace(merged);
          return merged;
        }

        if (localHasData && (!cloudHasData || localTime > cloudTime)) {
          const res = await pushCloudWorkspace(localCurrent);
          if (active) {
            setCloudBackend(res.backend);
            if (res.ok) setCloudSynced(true);
          }
        } else {
          setCloudSynced(true);
        }
        return localCurrent;
      }

      if (localCurrent.characters.length > 0 || localCurrent.chats.length > 0) {
        const stamped = {
          ...localCurrent,
          updatedAt: localCurrent.updatedAt || new Date().toISOString(),
        };
        const res = await pushCloudWorkspace(stamped);
        if (active) {
          setCloudBackend(res.backend);
          if (res.ok) setCloudSynced(true);
        }
      }
      return localCurrent;
    };

    const init = async () => {
      const [loaded, envRes] = await Promise.all([
        loadWorkspace(),
        fetch("/api/ai/env-status")
          .then((r) => r.json())
          .catch(() => ({ hasServerGeminiKey: false })),
      ]);
      if (!active) return;
      setWorkspace(loaded);
      setHasServerGeminiKey(Boolean(envRes?.hasServerGeminiKey));
      setHydrated(true);

      const finalState = await syncFromCloud(loaded);
      if (!active) return;

      try {
        const lastChatId = window.localStorage.getItem("bt_last_chat_id");
        if (lastChatId && finalState.chats.some((c) => c.id === lastChatId)) {
          setActiveChatId(lastChatId);
          setView("chat");
        }
      } catch {}
    };
    void init();

    const handleFocusSync = () => {
      if (document.visibilityState === "visible") {
        loadWorkspace().then((localNow) => {
          void syncFromCloud(localNow);
        });
      }
    };
    window.addEventListener("focus", handleFocusSync);
    document.addEventListener("visibilitychange", handleFocusSync);

    // Real-time 5-second background sync so phone <-> desktop stay live in sync
    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadWorkspace().then((localNow) => {
          void syncFromCloud(localNow);
        });
      }
    }, 5000);

    let bc: BroadcastChannel | null = null;
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      bc = new BroadcastChannel("bound-throne-sync");
      bc.onmessage = () => {
        loadWorkspace().then((fresh) => {
          if (active) setWorkspace(fresh);
        });
      };
    }

    return () => {
      active = false;
      window.clearInterval(pollTimer);
      window.removeEventListener("focus", handleFocusSync);
      document.removeEventListener("visibilitychange", handleFocusSync);
      bc?.close();
    };
  }, []);

  function openChat(chatId: string) {
    setActiveChatId(chatId);
    setView("chat");
    setMobileHistoryOpen(false);
    try {
      window.localStorage.setItem("bt_last_chat_id", chatId);
    } catch {}
  }

  function handleContinueOrStartChat(characterId: string) {
    const existing = workspace.chats.find((c) => c.characterId === characterId);
    if (existing) {
      openChat(existing.id);
      return;
    }
    handleCreateNewChat(characterId);
  }

  function handleCreateNewChat(characterId: string) {
    const character = workspace.characters.find((c) => c.id === characterId);
    if (!character) return;
    const defaultPersona =
      workspace.personas.find((p) => p.isDefault) || workspace.personas[0] || null;
    const newChat = createChatRecord(character, defaultPersona, workspace.wallpapers);
    updateWorkspace((prev) => ({
      ...prev,
      chats: [newChat, ...prev.chats],
    }));
    openChat(newChat.id);
  }

  function handleClearChatById(chatId: string) {
    const target = workspace.chats.find((c) => c.id === chatId);
    if (!target) return;
    const char = workspace.characters.find((x) => x.id === target.characterId);
    const now = new Date().toISOString();
    const freshMessages = char?.greeting?.trim()
      ? [
          {
            id: generateId("msg"),
            chatId: target.id,
            role: "assistant" as const,
            orderIndex: 0,
            activeIndex: 0,
            isPinned: false,
            createdAt: now,
            alternatives: [
              {
                id: generateId("alt"),
                content: char.greeting.trim(),
                createdAt: now,
                model: "greeting",
              },
            ],
            generatedImages: [],
          },
        ]
      : [];
    updateWorkspace((prev) => ({
      ...prev,
      chats: prev.chats.map((c) =>
        c.id === chatId
          ? {
              ...c,
              messages: freshMessages,
              updatedAt: now,
              _count: { messages: freshMessages.length },
            }
          : c
      ),
    }));
  }

  function handleClearCharacterChat(characterId: string) {
    const existing = workspace.chats.find((c) => c.characterId === characterId);
    if (existing) {
      handleClearChatById(existing.id);
      openChat(existing.id);
    } else {
      handleCreateNewChat(characterId);
    }
  }

  function handleRenameChat(chatId: string, newTitle: string) {
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    updateWorkspace((prev) => ({
      ...prev,
      chats: prev.chats.map((c) =>
        c.id === chatId ? { ...c, title: trimmed, updatedAt: new Date().toISOString() } : c
      ),
    }));
  }

  function handleLoadPresetCharacters() {
    updateWorkspace((prev) => {
      const existingIds = new Set(prev.characters.map((c) => c.id));
      const existingNames = new Set(prev.characters.map((c) => c.name.toLowerCase()));
      const toAdd = PRESET_CHARACTERS.filter(
        (p) => !existingIds.has(p.id) && !existingNames.has(p.name.toLowerCase())
      );
      if (toAdd.length === 0) return prev;
      return {
        ...prev,
        characters: [...toAdd, ...prev.characters],
      };
    });
  }

  function handleDeleteAllPresetCharacters() {
    updateWorkspace((prev) => {
      const presetIds = new Set(
        prev.characters.filter((c) => c.id.startsWith("preset-")).map((c) => c.id)
      );
      return {
        ...prev,
        characters: prev.characters.filter((c) => !presetIds.has(c.id)),
        chats: prev.chats.filter((ch) => !presetIds.has(ch.characterId)),
      };
    });
  }

  function handleDeleteChat(chatId: string) {
    updateWorkspace((prev) => ({
      ...prev,
      chats: prev.chats.filter((c) => c.id !== chatId),
    }));
    if (activeChatId === chatId) {
      setActiveChatId(null);
      setView("library");
      try {
        window.localStorage.removeItem("bt_last_chat_id");
      } catch {}
    }
  }

  function handleSaveCharacter(
    saved: SerializedCharacter,
    createdWallpaper?: SerializedWallpaper
  ) {
    updateWorkspace((prev) => {
      const exists = prev.characters.some((c) => c.id === saved.id);
      const nextWallpapers =
        createdWallpaper && !prev.wallpapers.some((w) => w.id === createdWallpaper.id)
          ? [createdWallpaper, ...prev.wallpapers]
          : prev.wallpapers;
      return {
        ...prev,
        wallpapers: nextWallpapers,
        characters: exists
          ? prev.characters.map((c) => (c.id === saved.id ? saved : c))
          : [saved, ...prev.characters],
      };
    });
    setStudioOpen(false);
    setEditingCharacter(null);
  }

  function handleForkCharacter(characterId: string) {
    const source = workspace.characters.find((c) => c.id === characterId);
    if (!source) return;
    const now = new Date().toISOString();
    const forkId = generateId("char");
    const forked: SerializedCharacter = {
      ...source,
      id: forkId,
      name: `${source.name} (Copy)`,
      forkedFromId: source.id,
      createdAt: now,
      updatedAt: now,
      visualAnchor: source.visualAnchor
        ? { ...source.visualAnchor, id: generateId("va"), characterId: forkId }
        : null,
    };
    updateWorkspace((prev) => ({
      ...prev,
      characters: [forked, ...prev.characters],
    }));
    setProfileCharacterId(forkId);
    setView("profile");
  }

  function handleDeleteCharacter(characterId: string) {
    updateWorkspace((prev) => ({
      ...prev,
      characters: prev.characters.filter((c) => c.id !== characterId),
      chats: prev.chats.filter((c) => c.characterId !== characterId),
      memories: prev.memories.filter((m) => m.characterId !== characterId),
      generatedImages: prev.generatedImages.filter((g) => g.characterId !== characterId),
    }));
    if (activeChat?.characterId === characterId) {
      setActiveChatId(null);
    }
    setView("library");
  }

  const charactersWithCounts: SerializedCharacter[] = workspace.characters.map((c) => ({
    ...c,
    _count: {
      chats: workspace.chats.filter((ch) => ch.characterId === c.id).length,
      memories: workspace.memories.filter((m) => m.characterId === c.id).length,
      generatedImages: workspace.generatedImages.filter((g) => g.characterId === c.id).length,
    },
  }));

  const rawActiveChat = workspace.chats.find((c) => c.id === activeChatId) || null;
  const activeCharacter = rawActiveChat
    ? workspace.characters.find((c) => c.id === rawActiveChat.characterId) || null
    : null;

  const activeChat: SerializedChat | null = rawActiveChat
    ? {
        ...rawActiveChat,
        character: activeCharacter || undefined,
        persona:
          workspace.personas.find((p) => p.id === rawActiveChat.personaId) || null,
        wallpaperOverride:
          workspace.wallpapers.find((w) => w.id === rawActiveChat.wallpaperOverrideId) ||
          null,
      }
    : null;

  const activeMemories = activeChat
    ? workspace.memories.filter(
        (m) =>
          m.characterId === activeChat.characterId &&
          (m.chatId === null || m.chatId === activeChat.id)
      )
    : [];

  async function handleUpdateActiveChat(patch: {
    personaId?: string | null;
    wallpaperOverrideId?: string | null;
    wallpaperSettings?: WallpaperSettings;
    memorySummaryOverride?: string | null;
  }) {
    if (!activeChatId) return;
    updateWorkspace((prev) => ({
      ...prev,
      chats: prev.chats.map((c) =>
        c.id === activeChatId
          ? {
              ...c,
              ...patch,
              updatedAt: new Date().toISOString(),
            }
          : c
      ),
    }));
  }

  async function handleUpdateCharacterTone(toneControls: ToneControls) {
    if (!activeCharacter) return;
    updateWorkspace((prev) => ({
      ...prev,
      characters: prev.characters.map((c) =>
        c.id === activeCharacter.id
          ? { ...c, toneControls, updatedAt: new Date().toISOString() }
          : c
      ),
    }));
  }

  async function handleUseSceneAsWallpaper(image: SerializedGeneratedImage) {
    const newWp: SerializedWallpaper = {
      id: generateId("wp"),
      name: `Scene: ${image.scenePrompt.slice(0, 32)}`,
      url: image.imageUrl,
      isPreset: false,
      category: "Generated Scene",
      defaultBlur: 3,
      defaultDim: 52,
      defaultVignette: 66,
      characterId: image.characterId,
      createdAt: new Date().toISOString(),
    };
    updateWorkspace((prev) => ({
      ...prev,
      wallpapers: [newWp, ...prev.wallpapers],
      chats: activeChatId
        ? prev.chats.map((c) =>
            c.id === activeChatId ? { ...c, wallpaperOverrideId: newWp.id } : c
          )
        : prev.chats,
    }));
    setLightboxImage(null);
  }

  const isLiveReady =
    workspace.aiConfig.provider === "openai-compatible"
      ? Boolean(workspace.aiConfig.llmBaseUrl.trim())
      : Boolean(workspace.aiConfig.geminiApiKey.trim() || hasServerGeminiKey);

  const navItems: { id: ActiveView; label: string; icon: typeof Compass }[] = [
    { id: "library", label: "My Characters", icon: Compass },
    { id: "wallpapers", label: "AI Wallpapers", icon: ImageIcon },
    { id: "personas", label: "My Profile", icon: User },
    { id: "settings", label: "Admin & Stats", icon: Settings },
  ];

  const profileChar = profileCharacterId
    ? charactersWithCounts.find((c) => c.id === profileCharacterId) || null
    : null;

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-[#0a0a0e] text-[#f2f0ed]">
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden h-full shrink-0 flex-col border-r border-white/10 bg-[#0f0f16] transition-all duration-200 md:flex ${
          sidebarCollapsed ? "w-[68px]" : "w-[272px]"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-3.5">
          {!sidebarCollapsed && (
            <button
              onClick={() => {
                setView("library");
                try {
                  window.localStorage.removeItem("bt_last_chat_id");
                } catch {}
              }}
              className="flex items-center gap-2 text-left"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#b82235] to-[#630d19] text-[#f3dfb8] shadow-md">
                <Flame className="h-4 w-4" />
              </div>
              <div>
                <p className="font-display text-base font-bold text-white">Bound Throne</p>
                <p className="flex items-center gap-1.5 text-xs text-[#a5a1b0]">
                  <span
                    className={`inline-block h-2 w-2 rounded-full ${
                      isLiveReady ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
                    }`}
                  />
                  {isLiveReady
                    ? cloudSynced
                      ? "Live • Cloud Synced"
                      : "Gemini Live"
                    : "Add API Key"}
                </p>
              </div>
            </button>
          )}
          <button
            onClick={() => setSidebarCollapsed((v) => !v)}
            className="rounded-lg p-1.5 text-[#a5a1b0] hover:bg-white/10 hover:text-white"
            aria-label="Toggle sidebar"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        </div>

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

        {!sidebarCollapsed && (
          <div className="mt-4 flex flex-1 flex-col overflow-hidden border-t border-white/10 pt-3">
            <p className="px-4 pb-2 text-xs font-semibold uppercase tracking-wider text-[#827d8f]">
              Recent Chats
            </p>
            <div className="flex-1 space-y-1 overflow-y-auto px-2.5 pb-4">
              {workspace.chats.length === 0 ? (
                <p className="px-2 py-3 text-xs text-[#756d80]">No chats yet.</p>
              ) : (
                workspace.chats.map((c) => {
                  const char = workspace.characters.find((x) => x.id === c.characterId);
                  const isCurrent = view === "chat" && activeChatId === c.id;
                  return (
                    <div
                      key={c.id}
                      onClick={() => {
                        if (longPressTriggeredRef.current) {
                          longPressTriggeredRef.current = false;
                          return;
                        }
                        openChat(c.id);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        openChatContextMenu(c);
                      }}
                      onTouchStart={() => startChatLongPress(c)}
                      onTouchEnd={cancelChatLongPress}
                      onTouchMove={cancelChatLongPress}
                      className={`group flex cursor-pointer select-none items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs transition ${
                        isCurrent
                          ? "border border-[#d4af63]/35 bg-[#1c1c28] text-white"
                          : "border border-transparent text-[#c2becc] hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <MessageSquare className="h-4 w-4 shrink-0 text-[#d4af63]" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {char?.name || "Character"}
                          </p>
                          <p className="truncate text-xs text-[#8a8596]">{c.title}</p>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openChatContextMenu(c);
                        }}
                        className="rounded p-1 text-[#a5a1b0] opacity-60 hover:bg-white/10 hover:text-white group-hover:opacity-100"
                        title="Chat options (View, Rename, Clear, Delete)"
                      >
                        <MoreVertical className="h-3.5 w-3.5" />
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
        {!hydrated ? (
          <div className="flex h-full items-center justify-center text-sm text-[#a5a1b0]">
            Loading workspace...
          </div>
        ) : view === "library" ? (
          <CharacterLibrary
            characters={charactersWithCounts}
            onStartChat={handleContinueOrStartChat}
            onCreateNewChat={handleCreateNewChat}
            onClearCharacterChat={handleClearCharacterChat}
            onViewProfile={(id) => {
              setProfileCharacterId(id);
              setView("profile");
            }}
            onEditCharacter={(char) => {
              setEditingCharacter(char);
              setStudioOpen(true);
            }}
            onForkCharacter={handleForkCharacter}
            onDeleteCharacter={handleDeleteCharacter}
            onCreateCharacter={() => {
              setEditingCharacter(null);
              setStudioOpen(true);
            }}
            onLoadPresets={handleLoadPresetCharacters}
            onDeleteAllPresets={handleDeleteAllPresetCharacters}
          />
        ) : view === "profile" && profileChar ? (
          <CharacterProfileView
            key={profileChar.id}
            character={profileChar}
            memories={workspace.memories.filter((m) => m.characterId === profileChar.id)}
            gallery={workspace.generatedImages.filter(
              (g) => g.characterId === profileChar.id
            )}
            wallpapers={workspace.wallpapers}
            characterChats={workspace.chats.filter(
              (c) => c.characterId === profileChar.id
            )}
            onBack={() => setView("library")}
            onStartChat={handleContinueOrStartChat}
            onCreateNewChat={handleCreateNewChat}
            onClearCharacterChat={handleClearCharacterChat}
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
                memories={activeMemories}
                wallpapers={workspace.wallpapers}
                aiConfig={workspace.aiConfig}
                hasServerGeminiKey={hasServerGeminiKey}
                showInspector={showInspector}
                onToggleInspector={() => setShowInspector((v) => !v)}
                onOpenMobileHistory={() => setMobileHistoryOpen(true)}
                onViewProfile={(id) => {
                  setProfileCharacterId(id);
                  setView("profile");
                }}
                onChatUpdated={(updated) => {
                  updateWorkspace((prev) => ({
                    ...prev,
                    chats: prev.chats.map((c) => (c.id === updated.id ? updated : c)),
                  }));
                }}
                onBranchCreated={(branched) => {
                  updateWorkspace((prev) => ({
                    ...prev,
                    chats: [branched, ...prev.chats],
                  }));
                  openChat(branched.id);
                }}
                onPinMemory={(content, orderIndex) => {
                  const mem: SerializedMemory = {
                    id: generateId("mem"),
                    characterId: activeCharacter.id,
                    chatId: activeChat.id,
                    title: `Pinned Turn #${orderIndex + 1}`,
                    content: content.slice(0, 600),
                    category: "pinned",
                    keywords: [],
                    isActive: true,
                    createdAt: new Date().toISOString(),
                  };
                  updateWorkspace((prev) => ({
                    ...prev,
                    memories: [mem, ...prev.memories],
                  }));
                }}
                onSceneGenerated={(img) => {
                  updateWorkspace((prev) => ({
                    ...prev,
                    generatedImages: [img, ...prev.generatedImages],
                  }));
                }}
                onInspectImage={setLightboxImage}
                onUseSceneAsWallpaper={handleUseSceneAsWallpaper}
                onOpenAiSetup={() => setView("settings")}
              />
            </div>

            {showInspector && (
              <div className="hidden h-full w-[320px] shrink-0 lg:block">
                <RightInspectorPanel
                  chat={activeChat}
                  character={activeCharacter}
                  memories={activeMemories}
                  wallpapers={workspace.wallpapers}
                  personas={workspace.personas}
                  aiConfig={workspace.aiConfig}
                  onClose={() => setShowInspector(false)}
                  onUpdateChat={handleUpdateActiveChat}
                  onUpdateCharacterTone={handleUpdateCharacterTone}
                  onMemoriesChange={(nextCharMemories) => {
                    updateWorkspace((prev) => {
                      const others = prev.memories.filter(
                        (m) => m.characterId !== activeCharacter.id
                      );
                      return { ...prev, memories: [...nextCharMemories, ...others] };
                    });
                  }}
                />
              </div>
            )}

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
                    wallpapers={workspace.wallpapers}
                    personas={workspace.personas}
                    aiConfig={workspace.aiConfig}
                    onClose={() => setShowInspector(false)}
                    onUpdateChat={handleUpdateActiveChat}
                    onUpdateCharacterTone={handleUpdateCharacterTone}
                    onMemoriesChange={(nextCharMemories) => {
                      updateWorkspace((prev) => {
                        const others = prev.memories.filter(
                          (m) => m.characterId !== activeCharacter.id
                        );
                        return { ...prev, memories: [...nextCharMemories, ...others] };
                      });
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        ) : view === "wallpapers" ? (
          <WallpaperManagerView
            wallpapers={workspace.wallpapers}
            characters={workspace.characters}
            aiConfig={workspace.aiConfig}
            onWallpapersChange={(wallpapers) =>
              updateWorkspace((prev) => ({ ...prev, wallpapers }))
            }
            onAssignToCharacter={async (characterId, wallpaperId) => {
              updateWorkspace((prev) => ({
                ...prev,
                characters: prev.characters.map((c) =>
                  c.id === characterId ? { ...c, defaultWallpaperId: wallpaperId } : c
                ),
              }));
            }}
          />
        ) : view === "personas" ? (
          <PersonaManagerView
            personas={workspace.personas}
            onPersonasChange={(personas: SerializedPersona[]) =>
              updateWorkspace((prev) => ({ ...prev, personas }))
            }
          />
        ) : (
          <SettingsView
            workspace={workspace}
            hasServerGeminiKey={hasServerGeminiKey}
            cloudBackend={cloudBackend}
            cloudSynced={cloudSynced}
            onSyncNow={async () => {
              const stamped = {
                ...workspace,
                updatedAt: workspace.updatedAt || new Date().toISOString(),
              };
              const { workspace: cloud, backend } = await pullCloudWorkspace();
              setCloudBackend(backend);
              if (
                cloud &&
                (cloud.updatedAt || "") > (stamped.updatedAt || "") &&
                (cloud.characters.length > 0 || cloud.chats.length > 0)
              ) {
                setWorkspace(cloud);
                await saveWorkspace(cloud);
                setCloudSynced(true);
                return `Pulled latest data from ${backend} (${cloud.characters.length} characters, ${cloud.chats.length} chats).`;
              }
              const res = await pushCloudWorkspace(stamped);
              setCloudBackend(res.backend);
              if (res.ok) {
                setCloudSynced(true);
                return `Synced to ${res.backend} (${stamped.characters.length} characters, ${stamped.chats.length} chats).`;
              }
              return `Sync failed (${res.backend}): ${res.error || "Check Netlify Blobs"}`;
            }}
            onUpdateAiConfig={(aiConfig: ClientAIConfig) =>
              updateWorkspace((prev) => ({ ...prev, aiConfig }))
            }
            onImportWorkspace={(imported) => {
              updateWorkspace((prev) => ({
                ...prev,
                characters: Array.isArray(imported.characters)
                  ? [...imported.characters, ...prev.characters]
                  : prev.characters,
                chats: Array.isArray(imported.chats)
                  ? [...imported.chats, ...prev.chats]
                  : prev.chats,
                personas: Array.isArray(imported.personas)
                  ? [...imported.personas, ...prev.personas]
                  : prev.personas,
                memories: Array.isArray(imported.memories)
                  ? [...imported.memories, ...prev.memories]
                  : prev.memories,
              }));
            }}
            onResetWorkspace={() => {
              const fresh = createEmptyWorkspace();
              fresh.aiConfig = workspace.aiConfig;
              fresh.updatedAt = new Date().toISOString();
              setActiveChatId(null);
              setProfileCharacterId(null);
              try {
                window.localStorage.removeItem("bt_last_chat_id");
              } catch {}
              setWorkspace(fresh);
              void saveWorkspace(fresh);
              void pushCloudWorkspace(fresh);
            }}
          />
        )}
      </main>

      {/* Mobile Slide-Over Recent Chats Drawer */}
      {mobileHistoryOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/75 backdrop-blur-sm md:hidden"
          onClick={() => setMobileHistoryOpen(false)}
        >
          <div
            className="flex h-full w-[82vw] max-w-[300px] flex-col border-r border-white/10 bg-[#101018]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
              <div className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-[#d62d44]" />
                <span className="font-display text-sm font-semibold">Recent Chats</span>
              </div>
              <button
                onClick={() => setMobileHistoryOpen(false)}
                className="rounded-lg p-1 text-[#a5a1b0]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
              {workspace.chats.length === 0 ? (
                <p className="p-2 text-xs text-[#756d80]">No chats yet.</p>
              ) : (
                workspace.chats.map((c) => {
                  const char = workspace.characters.find((x) => x.id === c.characterId);
                  return (
                    <div
                      key={c.id}
                      onClick={() => {
                        if (longPressTriggeredRef.current) {
                          longPressTriggeredRef.current = false;
                          return;
                        }
                        openChat(c.id);
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        openChatContextMenu(c);
                      }}
                      onTouchStart={() => startChatLongPress(c)}
                      onTouchEnd={cancelChatLongPress}
                      onTouchMove={cancelChatLongPress}
                      className={`flex w-full cursor-pointer select-none items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs ${
                        activeChatId === c.id
                          ? "border border-[#d4af63]/35 bg-[#1c1c28] text-white"
                          : "bg-white/5 text-[#d5d2de]"
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <MessageSquare className="h-4 w-4 shrink-0 text-[#d4af63]" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{char?.name || "Character"}</p>
                          <p className="truncate text-[11px] text-[#a5a1b0]">{c.title}</p>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openChatContextMenu(c);
                        }}
                        className="rounded-lg p-1.5 text-[#a5a1b0] hover:bg-white/10 hover:text-white"
                        aria-label="Chat actions"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-white/10 bg-[#0e0e16]/95 px-2 py-2 backdrop-blur-lg md:hidden">
        <button
          onClick={() => setView("library")}
          className={`flex flex-col items-center gap-0.5 text-[11px] ${
            view === "library" || view === "profile" ? "text-[#f0d8a8]" : "text-[#a5a1b0]"
          }`}
        >
          <Compass className="h-5 w-5" />
          <span>Characters</span>
        </button>
        <button
          onClick={() => {
            if (activeChat) {
              setView("chat");
            } else if (workspace.chats.length > 0) {
              openChat(workspace.chats[0].id);
            } else {
              setMobileHistoryOpen(true);
            }
          }}
          className={`flex flex-col items-center gap-0.5 text-[11px] ${
            view === "chat" ? "text-[#f0d8a8]" : "text-[#a5a1b0]"
          }`}
        >
          <MessageSquare className="h-5 w-5" />
          <span>Chats</span>
        </button>
        <button
          onClick={() => setView("wallpapers")}
          className={`flex flex-col items-center gap-0.5 text-[11px] ${
            view === "wallpapers" ? "text-[#f0d8a8]" : "text-[#a5a1b0]"
          }`}
        >
          <ImageIcon className="h-5 w-5" />
          <span>Walls</span>
        </button>
        <button
          onClick={() => setView("personas")}
          className={`flex flex-col items-center gap-0.5 text-[11px] ${
            view === "personas" ? "text-[#f0d8a8]" : "text-[#a5a1b0]"
          }`}
        >
          <User className="h-5 w-5" />
          <span>Profile</span>
        </button>
        <button
          onClick={() => setView("settings")}
          className={`flex flex-col items-center gap-0.5 text-[11px] ${
            view === "settings" ? "text-[#f0d8a8]" : "text-[#a5a1b0]"
          }`}
        >
          <Settings className="h-5 w-5" />
          <span>Admin</span>
        </button>
      </nav>

      {/* Character Studio Modal */}
      {studioOpen && (
        <CharacterStudioModal
          character={editingCharacter}
          wallpapers={workspace.wallpapers}
          aiConfig={workspace.aiConfig}
          onClose={() => {
            setStudioOpen(false);
            setEditingCharacter(null);
          }}
          onSaved={handleSaveCharacter}
        />
      )}

      {/* Recent Chat Long-Press / Context Action Sheet */}
      {chatMenuTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
          onClick={() => setChatMenuTarget(null)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-white/15 bg-[#151520] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-white">
                  {workspace.characters.find((x) => x.id === chatMenuTarget.characterId)
                    ?.name || "Chat"}
                </p>
                <p className="truncate text-xs text-[#a5a1b0]">{chatMenuTarget.title}</p>
              </div>
              <button
                onClick={() => setChatMenuTarget(null)}
                className="rounded-lg p-1 text-[#a5a1b0] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isRenamingChat ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleRenameChat(chatMenuTarget.id, renameChatDraft);
                  setChatMenuTarget(null);
                }}
                className="space-y-3 p-4"
              >
                <label className="text-xs font-medium text-[#c9c5d3]">
                  Edit Chat Title
                </label>
                <input
                  value={renameChatDraft}
                  autoFocus
                  onChange={(e) => setRenameChatDraft(e.target.value)}
                  className="w-full rounded-xl border border-[#d4af63]/50 bg-[#0e0e15] px-3 py-2.5 text-sm text-white outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsRenamingChat(false)}
                    className="rounded-xl border border-white/12 px-3 py-2 text-xs text-[#c9c5d3]"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#b82235] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Check className="h-3.5 w-3.5" /> Save Title
                  </button>
                </div>
              </form>
            ) : (
              <div className="divide-y divide-white/5 p-2">
                <button
                  onClick={() => {
                    const id = chatMenuTarget.id;
                    setChatMenuTarget(null);
                    openChat(id);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm text-white hover:bg-white/10"
                >
                  <Eye className="h-4 w-4 text-[#d4af63]" />
                  View / Open Chat
                </button>
                <button
                  onClick={() => setIsRenamingChat(true)}
                  className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm text-white hover:bg-white/10"
                >
                  <Pencil className="h-4 w-4 text-[#d4af63]" />
                  Edit Chat Title
                </button>
                <button
                  onClick={() => {
                    const id = chatMenuTarget.id;
                    setChatMenuTarget(null);
                    handleClearChatById(id);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm text-white hover:bg-white/10"
                >
                  <Eraser className="h-4 w-4 text-amber-300" />
                  Clear Chat Messages
                </button>
                <button
                  onClick={() => {
                    const id = chatMenuTarget.id;
                    setChatMenuTarget(null);
                    handleDeleteChat(id);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm text-[#f2b5bd] hover:bg-[#b82235]/25"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete Chat
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Scene Lightbox */}
      <ImageLightbox
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
        onUseAsWallpaper={handleUseSceneAsWallpaper}
      />
    </div>
  );
}

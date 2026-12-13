"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  FastForward,
  GitBranch,
  Image as ImageIcon,
  Menu,
  PanelRight,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  User,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { loadDraft, saveDraft } from "@/lib/client/indexeddb";
import {
  SerializedCharacter,
  SerializedChat,
  SerializedGeneratedImage,
  SerializedMessage,
  SerializedWallpaper,
  extractScenePrompts,
} from "@/lib/types";
import { RoleplayText } from "./RoleplayText";

interface ChatWorkspaceProps {
  chat: SerializedChat;
  character: SerializedCharacter;
  wallpapers: SerializedWallpaper[];
  showInspector: boolean;
  onToggleInspector: () => void;
  onOpenMobileHistory: () => void;
  onViewProfile: (characterId: string) => void;
  onChatUpdated: (chat: SerializedChat) => void;
  onBranchCreated: (chat: SerializedChat) => void;
  onInspectImage: (image: SerializedGeneratedImage) => void;
  onUseSceneAsWallpaper?: (image: SerializedGeneratedImage) => Promise<void>;
  activeLlmProvider?: string;
  onOpenAiSetup?: () => void;
  onStartNewChat?: () => void;
}

interface BannerState {
  type: "rate_limit" | "refusal" | "error";
  title: string;
  message: string;
  suggestion?: string;
}

export function ChatWorkspace({
  chat,
  character,
  wallpapers,
  showInspector,
  onToggleInspector,
  onOpenMobileHistory,
  onViewProfile,
  onChatUpdated,
  onBranchCreated,
  onInspectImage,
  onUseSceneAsWallpaper,
  activeLlmProvider,
  onOpenAiSetup,
  onStartNewChat,
}: ChatWorkspaceProps) {
  const [messages, setMessages] = useState<SerializedMessage[]>(chat.messages || []);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerState | null>(null);
  const [wallpaperPreviewMode, setWallpaperPreviewMode] = useState(false);

  // Inline chat title editing
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(chat.title);

  // Inline message editing
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Scene generation loading state per message
  const [generatingSceneFor, setGeneratingSceneFor] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  function handleSpeak(msgId: string, text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speakingId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const spoken = text.replace(/\*[^*]+\*/g, "").replace(/"/g, "").trim() || text;
    const utter = new SpeechSynthesisUtterance(spoken);
    utter.rate = 0.98;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(msgId);
    window.speechSynthesis.speak(utter);
  }

  const abortRef = useRef<AbortController | null>(null);
  const touchStartX = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<SerializedMessage[]>(chat.messages || []);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Load IndexedDB draft asynchronously for this chat
  useEffect(() => {
    let active = true;
    loadDraft(chat.id).then((saved) => {
      if (active) setInput(saved);
    });
    return () => {
      active = false;
    };
  }, [chat.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, streamingText]);

  const activeWallpaper = useMemo(() => {
    if (chat.wallpaperOverride) return chat.wallpaperOverride;
    if (chat.wallpaperOverrideId) {
      const found = wallpapers.find((w) => w.id === chat.wallpaperOverrideId);
      if (found) return found;
    }
    if (character.defaultWallpaperId) {
      return wallpapers.find((w) => w.id === character.defaultWallpaperId) || null;
    }
    return null;
  }, [chat.wallpaperOverride, chat.wallpaperOverrideId, character.defaultWallpaperId, wallpapers]);

  function handleDraftChange(val: string) {
    setInput(val);
    saveDraft(chat.id, val);
  }

  async function handleSaveTitle() {
    const trimmed = titleDraft.trim();
    setEditingTitle(false);
    if (!trimmed || trimmed === chat.title) {
      setTitleDraft(chat.title);
      return;
    }
    const res = await fetch(`/api/chats/${chat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: trimmed }),
    });
    const data = await res.json();
    if (res.ok && data.chat) {
      onChatUpdated(data.chat);
    }
  }

  function handleStopStream() {
    abortRef.current?.abort();
    abortRef.current = null;
  }

  async function runStream(payload: {
    content?: string;
    regenerateMessageId?: string;
    continueTurn?: boolean;
  }) {
    if (streaming) return;
    setStreaming(true);
    setStreamingText("");
    setBanner(null);
    setRegeneratingId(payload.regenerateMessageId ?? null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch(`/api/chats/${chat.id}/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: "Stream failed" }));
        setBanner({
          type: "error",
          title: "Connection Interrupted",
          message: err.error || `Server returned HTTP ${res.status}`,
        });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const lines = frame.split("\n");
          let eventType = "message";
          let dataLine = "";
          for (const line of lines) {
            if (line.startsWith("event:")) eventType = line.slice(6).trim();
            if (line.startsWith("data:")) dataLine += line.slice(5).trim();
          }
          if (!dataLine) continue;

          try {
            const parsed = JSON.parse(dataLine);
            if (eventType === "user_message" && parsed.message) {
              const next = [...messagesRef.current, parsed.message];
              messagesRef.current = next;
              setMessages(next);
            } else if (eventType === "delta" && typeof parsed.text === "string") {
              setStreamingText((prev) => prev + parsed.text);
            } else if (eventType === "rate_limit") {
              setBanner({
                type: "rate_limit",
                title: `Upstream Quota / Rate Limit (${parsed.provider || "LLM"})`,
                message: parsed.message,
                suggestion:
                  "Your drafts and chat history remain fully unlocked. Retry in a moment or switch to a local model in .env.",
              });
            } else if (eventType === "refusal") {
              setBanner({
                type: "refusal",
                title: "Upstream Policy Redirection",
                message: parsed.reason,
                suggestion: parsed.suggestion,
              });
            } else if (eventType === "error") {
              setBanner({
                type: "error",
                title: "Provider Error",
                message: parsed.message || "Unexpected streaming error",
              });
            } else if (eventType === "done" && parsed.message) {
              const finalMsg = parsed.message as SerializedMessage;
              const prev = messagesRef.current;
              const exists = prev.some((m) => m.id === finalMsg.id);
              const next = exists
                ? prev.map((m) => (m.id === finalMsg.id ? finalMsg : m))
                : [...prev, finalMsg];
              messagesRef.current = next;
              setMessages(next);
              onChatUpdated({ ...chat, messages: next });
            }
          } catch {
            // ignore malformed frame
          }
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        // User intentionally stopped streaming
      } else {
        setBanner({
          type: "error",
          title: "Stream Disconnected",
          message: err instanceof Error ? err.message : "Network error",
        });
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
      setStreamingText("");
      setRegeneratingId(null);
    }
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || streaming) return;
    setInput("");
    saveDraft(chat.id, "");
    await runStream({ content: trimmed });
  }

  async function handleSwipe(messageId: string, direction: "prev" | "next") {
    const res = await fetch(`/api/messages/${messageId}/swipe`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ direction }),
    });
    const data = await res.json();
    if (res.ok && data.message) {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? data.message : m))
      );
    }
  }

  async function handleSaveEdit(messageId: string) {
    if (!editDraft.trim()) return;
    const res = await fetch(`/api/messages/${messageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: editDraft.trim() }),
    });
    const data = await res.json();
    if (res.ok && data.message) {
      setMessages((prev) =>
        prev.map((m) => (m.id === messageId ? data.message : m))
      );
      setEditingId(null);
    }
  }

  async function handleTogglePin(msg: SerializedMessage) {
    const res = await fetch(`/api/messages/${msg.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPinned: !msg.isPinned }),
    });
    const data = await res.json();
    if (res.ok && data.message) {
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? data.message : m))
      );
    }
  }

  async function handleDeleteMessage(messageId: string) {
    const res = await fetch(`/api/messages/${messageId}`, { method: "DELETE" });
    if (res.ok) {
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
    }
  }

  async function handleRewind(messageId: string) {
    const res = await fetch(`/api/chats/${chat.id}/rewind`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId }),
    });
    const data = await res.json();
    if (res.ok && data.chat) {
      setMessages(data.chat.messages || []);
      onChatUpdated(data.chat);
    }
  }

  async function handleBranch(messageId: string) {
    const res = await fetch(`/api/chats/${chat.id}/branch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId }),
    });
    const data = await res.json();
    if (res.ok && data.chat) {
      onBranchCreated(data.chat);
    }
  }

  async function handleGenerateScene(msg: SerializedMessage, explicitPrompt?: string) {
    if (generatingSceneFor) return;
    const alt = msg.alternatives[msg.activeIndex] || msg.alternatives[0];
    const scenePrompt =
      explicitPrompt ||
      extractScenePrompts(alt?.content || "")[0] ||
      (alt?.content || "").replace(/\[scene:[^\]]+\]/gi, "").trim().slice(0, 260);

    if (!scenePrompt) return;

    const priorImage = [...messages]
      .reverse()
      .flatMap((m) => m.generatedImages || [])[0];

    setGeneratingSceneFor(msg.id);
    setBanner(null);
    try {
      const res = await fetch("/api/chat/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterId: character.id,
          chatId: chat.id,
          messageId: msg.id,
          scenePrompt,
          priorImageId: priorImage?.id ?? null,
        }),
      });
      const data = await res.json();
      if (res.status === 429) {
        setBanner({
          type: "rate_limit",
          title: "Scene Renderer Rate Limit",
          message: data.error || "Please wait a moment before generating another scene.",
        });
        return;
      }
      if (!res.ok) {
        setBanner({
          type: "error",
          title: "Scene Generation Failed",
          message: data.error || "Could not render scene.",
        });
        return;
      }

      if (data.image) {
        const img = data.image as SerializedGeneratedImage;
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id !== msg.id) return m;
            const existing = m.generatedImages || [];
            if (existing.some((x) => x.id === img.id)) return m;
            return { ...m, generatedImages: [img, ...existing] };
          })
        );
      }
    } finally {
      setGeneratingSceneFor(null);
    }
  }

  const wpBlur = wallpaperPreviewMode ? 0 : chat.wallpaperSettings.blur;
  const wpDim = wallpaperPreviewMode ? 12 : chat.wallpaperSettings.dim;
  const wpVignette = wallpaperPreviewMode ? 35 : chat.wallpaperSettings.vignette;

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#09080c]">
      {/* Dynamic Per-Character / Per-Thread Wallpaper Layer */}
      {activeWallpaper && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={activeWallpaper.url}
            alt={activeWallpaper.name}
            className="h-full w-full scale-105 object-cover transition-all duration-300"
            style={{ filter: `blur(${wpBlur}px)` }}
          />
          <div
            className="absolute inset-0 transition-all duration-300"
            style={{ backgroundColor: `rgba(9, 8, 12, ${wpDim / 100})` }}
          />
          <div
            className="absolute inset-0 transition-all duration-300"
            style={{
              background: `radial-gradient(circle, transparent 32%, rgba(0,0,0,${wpVignette / 100}) 100%)`,
            }}
          />
          <div className="bt-grain absolute inset-0 opacity-60" />
        </div>
      )}

      {/* Sticky Chat Header */}
      <header className="relative z-20 flex items-center justify-between border-b border-white/10 bg-[#100e16]/85 px-3 py-2.5 backdrop-blur-md sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            onClick={onOpenMobileHistory}
            className="rounded-lg p-1.5 text-[#b7afbf] hover:bg-white/10 hover:text-white md:hidden"
            aria-label="Open recent chats drawer"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            onClick={() => onViewProfile(character.id)}
            className="h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-[#c5a059]/40 bg-[#0c0a10]"
            title="View Character Profile"
          >
            {character.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={character.avatarUrl}
                alt={character.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-[#c5a059]">
                <User className="h-4 w-4" />
              </div>
            )}
          </button>

          <div className="min-w-0">
            <button
              onClick={() => onViewProfile(character.id)}
              className="block truncate font-display text-sm font-semibold text-[#ece7df] hover:text-[#e6c989] sm:text-base"
            >
              {character.name}
            </button>
            {editingTitle ? (
              <input
                value={titleDraft}
                autoFocus
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={handleSaveTitle}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSaveTitle();
                  if (e.key === "Escape") {
                    setTitleDraft(chat.title);
                    setEditingTitle(false);
                  }
                }}
                className="mt-0.5 w-48 rounded border border-[#c5a059]/50 bg-[#18141f] px-1.5 py-0.5 text-[11px] text-[#ece7df] outline-none"
              />
            ) : (
              <button
                onClick={() => setEditingTitle(true)}
                className="flex items-center gap-1 truncate text-[11px] text-[#c5a059]/85 hover:text-[#e6c989]"
                title="Click to rename chronicle"
              >
                <span className="truncate">{chat.title}</span>
                <Pencil className="h-2.5 w-2.5 shrink-0 opacity-60" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {activeLlmProvider === "mock" && onOpenAiSetup && (
            <button
              onClick={onOpenAiSetup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/25"
              title="Currently in offline demo mode. Click to connect your free Gemini API key for real AI chat."
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Demo Mode • Connect Gemini AI</span>
            </button>
          )}

          {onStartNewChat && (
            <button
              onClick={onStartNewChat}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-[#b7afbf] transition hover:border-[#d4af63]/45 hover:text-white"
              title="Start a brand-new chat thread with this character"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New</span>
            </button>
          )}

          <button
            onClick={() => setWallpaperPreviewMode((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${
              wallpaperPreviewMode
                ? "border-[#c5a059] bg-[#c5a059]/20 text-[#e6c989]"
                : "border-white/10 bg-white/5 text-[#b7afbf] hover:text-white"
            }`}
            title="Toggle Wallpaper Preview"
          >
            {wallpaperPreviewMode ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">Backdrop</span>
          </button>

          <button
            onClick={onToggleInspector}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${
              showInspector
                ? "border-[#c5a059]/50 bg-[#c5a059]/15 text-[#e6c989]"
                : "border-white/10 bg-white/5 text-[#b7afbf] hover:text-white"
            }`}
            title="Toggle Lore & Anchor Inspector"
          >
            <PanelRight className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Inspector</span>
          </button>
        </div>
      </header>

      {/* Non-Blocking Quota / Safety Refusal Banner */}
      {banner && !wallpaperPreviewMode && (
        <div
          className={`relative z-20 mx-3 mt-3 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs backdrop-blur-md sm:mx-6 ${
            banner.type === "rate_limit"
              ? "border-[#c5a059]/45 bg-[#2a2114]/90 text-[#f1dbb0]"
              : banner.type === "refusal"
              ? "border-[#c4283d]/45 bg-[#261217]/90 text-[#f3c2c8]"
              : "border-red-500/40 bg-[#241015]/90 text-red-200"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {banner.type === "refusal" ? (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#c4283d]" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#c5a059]" />
            )}
            <div>
              <p className="font-semibold">{banner.title}</p>
              <p className="mt-0.5 opacity-90">{banner.message}</p>
              {banner.suggestion && (
                <p className="mt-1 text-[11px] opacity-75">{banner.suggestion}</p>
              )}
            </div>
          </div>
          <button
            onClick={() => setBanner(null)}
            className="rounded p-1 opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Messages Feed */}
      <div
        className={`relative z-10 flex-1 overflow-y-auto px-3 py-5 transition-opacity duration-300 sm:px-6 ${
          wallpaperPreviewMode ? "pointer-events-none opacity-10" : "opacity-100"
        }`}
      >
        <div className="mx-auto max-w-3xl space-y-5 pb-4">
          {messages.map((msg, idx) => {
            const isUser = msg.role === "user";
            const isRegeneratingThis = streaming && regeneratingId === msg.id;
            const activeAlt = msg.alternatives[msg.activeIndex] || msg.alternatives[0];
            const displayContent = isRegeneratingThis
              ? streamingText
              : activeAlt?.content || "";
            const sceneCues = extractScenePrompts(displayContent);
            const cleanText = displayContent.replace(/\[scene:[^\]]+\]/gi, "").trim();
            const altCount = msg.alternatives.length;
            const isLastAssistant =
              !isUser && idx === messages.length - 1 && !streaming;
            const hasLaterTurns = idx < messages.length - 1;

            return (
              <div
                key={msg.id}
                onTouchStart={(e) => {
                  if (!isUser && altCount > 1) {
                    touchStartX.current = e.touches[0].clientX;
                  }
                }}
                onTouchEnd={(e) => {
                  if (!isUser && altCount > 1 && touchStartX.current !== null) {
                    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
                    if (deltaX > 55 && msg.activeIndex > 0) {
                      handleSwipe(msg.id, "prev");
                    } else if (deltaX < -55 && msg.activeIndex < altCount - 1) {
                      handleSwipe(msg.id, "next");
                    }
                    touchStartX.current = null;
                  }
                }}
                className={`group flex flex-col ${isUser ? "items-end" : "items-start"}`}
              >
                <div className="mb-1.5 flex items-center gap-2 px-1 text-xs text-[#a5a1b0]">
                  <span className="font-semibold text-[#eceaf0]">
                    {isUser ? chat.persona?.name || "You" : character.name}
                  </span>
                  {msg.isPinned && (
                    <span className="inline-flex items-center gap-0.5 text-[#c5a059]">
                      <Pin className="h-3 w-3" /> Pinned
                    </span>
                  )}
                  {activeAlt?.blocked && (
                    <span className="text-[#e38b96]">• Policy Redirected</span>
                  )}
                </div>

                {/* Bubble */}
                <div
                  className={`relative max-w-[92%] rounded-2xl border px-5 py-3.5 text-[15px] leading-[1.68] shadow-lg backdrop-blur-md sm:max-w-[85%] sm:text-[16px] ${
                    isUser
                      ? "border-[#b82235]/45 bg-[#2a1219]/90 text-[#f7f5f2]"
                      : "border-white/12 bg-[#14141c]/92 text-[#f2f0ed]"
                  }`}
                >
                  {editingId === msg.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={4}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="w-full min-w-[240px] rounded-xl border border-[#c5a059]/40 bg-[#0d0b11] p-2.5 text-sm text-[#ece7df] outline-none sm:min-w-[420px]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#9a91a4]"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleSaveEdit(msg.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#9e1b2a] px-3 py-1 text-xs text-white"
                        >
                          <Check className="h-3.5 w-3.5" /> Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <RoleplayText
                        content={cleanText}
                        streaming={isRegeneratingThis}
                      />

                      {/* Inline [scene: ...] Cue Cards */}
                      {!isRegeneratingThis && sceneCues.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {sceneCues.map((cue, sIdx) => (
                            <div
                              key={sIdx}
                              className="flex flex-col gap-2 rounded-xl border border-[#c5a059]/25 bg-[#0e0c13]/90 p-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#c5a059]">
                                  <Sparkles className="h-3 w-3" /> Scene Cue Detected
                                </p>
                                <p className="mt-0.5 text-xs text-[#c8c0d0]">{cue}</p>
                              </div>
                              <button
                                onClick={() => handleGenerateScene(msg, cue)}
                                disabled={Boolean(generatingSceneFor)}
                                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#c5a059]/40 bg-[#c5a059]/15 px-3 py-1.5 text-xs font-medium text-[#e6c989] transition hover:bg-[#c5a059]/25 disabled:opacity-50"
                              >
                                <ImageIcon className="h-3.5 w-3.5" />
                                {generatingSceneFor === msg.id
                                  ? "Rendering..."
                                  : "Render Scene"}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Skeleton Loader while generating scene */}
                      {generatingSceneFor === msg.id && (
                        <div className="mt-3 aspect-video w-full animate-pulse rounded-xl border border-[#c5a059]/25 bg-gradient-to-br from-[#1d1724] via-[#141019] to-[#0c0a10] p-4">
                          <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-[#c5a059]">
                            <Sparkles className="h-5 w-5 animate-spin" />
                            <span>Conjuring scene frame with visual anchor...</span>
                          </div>
                        </div>
                      )}

                      {/* Rendered In-Between Scene Images */}
                      {msg.generatedImages && msg.generatedImages.length > 0 && (
                        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {msg.generatedImages.map((img) => (
                            <div
                              key={img.id}
                              className="group/img overflow-hidden rounded-xl border border-[#d4af63]/30 bg-black"
                            >
                              <button
                                type="button"
                                onClick={() => onInspectImage(img)}
                                className="relative block w-full text-left"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={img.imageUrl}
                                  alt={img.scenePrompt}
                                  className="aspect-video w-full object-cover transition duration-300 group-hover/img:scale-105"
                                />
                                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-2">
                                  <p className="line-clamp-1 text-xs text-[#f0d8a8]">
                                    {img.scenePrompt}
                                  </p>
                                </div>
                              </button>
                              {onUseSceneAsWallpaper && (
                                <button
                                  type="button"
                                  onClick={() => onUseSceneAsWallpaper(img)}
                                  className="flex w-full items-center justify-center gap-1.5 border-t border-white/10 bg-[#14141c] py-1.5 text-xs font-medium text-[#d4af63] transition hover:bg-[#1f1f2b] hover:text-white"
                                >
                                  <ImageIcon className="h-3.5 w-3.5" />
                                  Set as Chat Wallpaper
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* Action Bar + Swipe Controls */}
                {!isRegeneratingThis && editingId !== msg.id && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1 px-1 text-[11px] text-[#9a91a4]">
                    {!isUser && (
                      <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#121018]/90 px-1.5 py-0.5">
                        <button
                          onClick={() => handleSwipe(msg.id, "prev")}
                          disabled={msg.activeIndex <= 0}
                          className="p-0.5 text-[#c8c0d0] disabled:opacity-30"
                          title="Previous alternative"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[28px] text-center text-[10px] text-[#c5a059]">
                          {msg.activeIndex + 1}/{Math.max(1, altCount)}
                        </span>
                        <button
                          onClick={() => handleSwipe(msg.id, "next")}
                          disabled={msg.activeIndex >= altCount - 1}
                          className="p-0.5 text-[#c8c0d0] disabled:opacity-30"
                          title="Next alternative"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => runStream({ regenerateMessageId: msg.id })}
                          disabled={streaming}
                          className={`ml-0.5 rounded p-0.5 transition hover:text-[#e6c989] ${
                            isLastAssistant ? "text-[#e6c989]" : "text-[#9a91a4]"
                          }`}
                          title="Regenerate new swipe alternative"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    {!isUser && (
                      <button
                        onClick={() => handleSpeak(msg.id, cleanText)}
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-white/10 ${
                          speakingId === msg.id ? "text-[#d4af63]" : "hover:text-white"
                        }`}
                        title={speakingId === msg.id ? "Stop voice" : "Listen aloud"}
                      >
                        {speakingId === msg.id ? (
                          <VolumeX className="h-3.5 w-3.5" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}

                    <button
                      onClick={() => handleGenerateScene(msg)}
                      disabled={Boolean(generatingSceneFor)}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-white/10 hover:text-[#e6c989]"
                      title="Generate in-between scene image"
                    >
                      <ImageIcon className="h-3 w-3" />
                      <span className="hidden sm:inline">Scene</span>
                    </button>

                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(cleanText);
                        setCopiedId(msg.id);
                        setTimeout(() => setCopiedId(null), 1400);
                      }}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-white/10 hover:text-white"
                      title="Copy text"
                    >
                      {copiedId === msg.id ? (
                        <Check className="h-3 w-3 text-[#c5a059]" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>

                    <button
                      onClick={() => {
                        setEditingId(msg.id);
                        setEditDraft(activeAlt?.content || "");
                      }}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-white/10 hover:text-white"
                      title="Edit message"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>

                    <button
                      onClick={() => handleBranch(msg.id)}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-white/10 hover:text-[#e6c989]"
                      title="Branch into new thread from here"
                    >
                      <GitBranch className="h-3 w-3" />
                    </button>

                    {hasLaterTurns && (
                      <button
                        onClick={() => handleRewind(msg.id)}
                        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-white/10 hover:text-[#e6c989]"
                        title="Rewind thread to here (remove later turns)"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}

                    <button
                      onClick={() => handleTogglePin(msg)}
                      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-white/10 ${
                        msg.isPinned ? "text-[#c5a059]" : "hover:text-white"
                      }`}
                      title="Pin to character memory"
                    >
                      <Pin className="h-3 w-3" />
                    </button>

                    <button
                      onClick={() => handleDeleteMessage(msg.id)}
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-[#9e1b2a]/20 hover:text-[#e38b96]"
                      title="Delete turn"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {/* New Assistant Turn Streaming Bubble */}
          {streaming && !regeneratingId && (
            <div className="flex flex-col items-start">
              <div className="mb-1.5 flex items-center gap-2 px-1 text-xs font-semibold text-[#eceaf0]">
                <span>{character.name}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#d4af63]/15 px-2 py-0.5 text-[11px] font-normal text-[#e6c989]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#d4af63]" />
                  {streamingText
                    ? `typing • ${streamingText.trim().split(/\s+/).length} words`
                    : "thinking..."}
                </span>
              </div>
              <div className="max-w-[92%] rounded-2xl border border-[#c5a059]/30 bg-[#14141c]/94 px-5 py-3.5 text-[15px] leading-[1.68] text-[#f2f0ed] shadow-lg backdrop-blur-md sm:max-w-[85%] sm:text-[16px]">
                <RoleplayText content={streamingText} streaming />
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Thumb-Friendly Composer */}
      <form
        onSubmit={handleSend}
        className="relative z-20 border-t border-white/10 bg-[#100e16]/90 px-3 py-3 pb-20 backdrop-blur-md sm:px-6 md:pb-3"
      >
        <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-white/15 bg-[#181420]/95 p-2 shadow-lg focus-within:border-[#c5a059]/50">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => handleDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={`Message ${character.name}... (use *italics* for actions)`}
            className="max-h-36 flex-1 resize-none bg-transparent px-3 py-2 text-[15px] text-[#f2f0ed] placeholder-[#827d8f] outline-none"
          />

          {/* Continue Turn (let character speak again) */}
          {!streaming && !input.trim() && messages.length > 0 && (
            <button
              type="button"
              onClick={() => runStream({ continueTurn: true })}
              className="flex h-10 shrink-0 items-center gap-1 rounded-xl border border-[#c5a059]/30 bg-[#c5a059]/10 px-3 text-xs font-medium text-[#e6c989] transition hover:bg-[#c5a059]/20"
              title="Let character continue the scene"
            >
              <FastForward className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Continue</span>
            </button>
          )}

          {streaming ? (
            <button
              type="button"
              onClick={handleStopStream}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#c4283d]/50 bg-[#9e1b2a]/30 text-[#f2b5bd] transition hover:bg-[#9e1b2a]/50"
              aria-label="Stop streaming"
              title="Stop streaming"
            >
              <Square className="h-4 w-4 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#9e1b2a] text-[#ece7df] shadow-md shadow-[#9e1b2a]/30 transition hover:bg-[#b82234] disabled:opacity-40"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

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
  KeyRound,
  Menu,
  PanelRight,
  Pencil,
  Pin,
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
import { ClientAIConfig, generateId } from "@/lib/client/store";
import { composeRoleplayPrompt } from "@/lib/prompt/composer";
import {
  CHAT_STYLE_META,
  ChatStyle,
  MessageAlternative,
  SerializedCharacter,
  SerializedChat,
  SerializedGeneratedImage,
  SerializedMemory,
  SerializedMessage,
  extractScenePrompts,
} from "@/lib/types";
import { RoleplayText } from "./RoleplayText";

interface ChatWorkspaceProps {
  chat: SerializedChat;
  character: SerializedCharacter;
  memories: SerializedMemory[];
  aiConfig: ClientAIConfig;
  hasServerGeminiKey: boolean;
  showInspector: boolean;
  onToggleInspector: () => void;
  onOpenMobileHistory: () => void;
  onViewProfile: (characterId: string) => void;
  onChatUpdated: (chat: SerializedChat) => void;
  onBranchCreated: (chat: SerializedChat) => void;
  onPinMemory: (content: string, orderIndex: number) => void;
  onSceneGenerated: (image: SerializedGeneratedImage) => void;
  onInspectImage: (image: SerializedGeneratedImage) => void;
  onOpenAiSetup: () => void;
}

interface BannerState {
  type: "rate_limit" | "refusal" | "error" | "missing_key";
  title: string;
  message: string;
  suggestion?: string;
}

export function ChatWorkspace({
  chat,
  character,
  memories,
  aiConfig,
  hasServerGeminiKey,
  showInspector,
  onToggleInspector,
  onOpenMobileHistory,
  onViewProfile,
  onChatUpdated,
  onBranchCreated,
  onPinMemory,
  onSceneGenerated,
  onInspectImage,
  onOpenAiSetup,
}: ChatWorkspaceProps) {
  const messages = useMemo(() => chat.messages || [], [chat.messages]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [banner, setBanner] = useState<BannerState | null>(null);

  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(chat.title);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [generatingSceneFor, setGeneratingSceneFor] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const touchStartX = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<SerializedMessage[]>(chat.messages || []);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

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

  const isAiReady =
    aiConfig.provider === "openai-compatible"
      ? Boolean(
          hasServerGeminiKey ||
            (aiConfig.llmBaseUrl.trim() &&
              (aiConfig.llmApiKey.trim() ||
                aiConfig.groqApiKey?.trim() ||
                aiConfig.llmBaseUrl.includes("localhost") ||
                aiConfig.llmBaseUrl.includes("127.0.0.1")))
        )
      : Boolean(aiConfig.geminiApiKey.trim() || hasServerGeminiKey);

  function commitMessages(next: SerializedMessage[], titleOverride?: string) {
    messagesRef.current = next;
    onChatUpdated({
      ...chat,
      title: titleOverride ?? chat.title,
      messages: next,
      updatedAt: new Date().toISOString(),
      _count: { messages: next.length },
    });
  }

  function handleDraftChange(val: string) {
    setInput(val);
    saveDraft(chat.id, val);
  }

  function handleSaveTitle() {
    const trimmed = titleDraft.trim();
    setEditingTitle(false);
    if (!trimmed || trimmed === chat.title) {
      setTitleDraft(chat.title);
      return;
    }
    commitMessages(messagesRef.current, trimmed);
  }

  function handleStopStream() {
    abortRef.current?.abort();
    abortRef.current = null;
  }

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

  async function runStream(opts: {
    content?: string;
    regenerateMessageId?: string;
    continueTurn?: boolean;
  }) {
    if (streaming) return;

    if (!isAiReady) {
      setBanner({
        type: "missing_key",
        title: "Connect Your Gemini API Key to Chat Live",
        message: "No API key is configured yet. Open Admin & Stats to paste your free Gemini API key.",
      });
      return;
    }

    setStreaming(true);
    setStreamingText("");
    setBanner(null);
    setRegeneratingId(opts.regenerateMessageId ?? null);

    const now = new Date().toISOString();
    let workingMessages = [...messagesRef.current];
    let contextMessages = [...workingMessages];
    let targetMessage: SerializedMessage | null = null;

    if (opts.regenerateMessageId) {
      const idx = workingMessages.findIndex((m) => m.id === opts.regenerateMessageId);
      if (idx === -1) {
        setStreaming(false);
        return;
      }
      targetMessage = workingMessages[idx];
      contextMessages = workingMessages.slice(0, idx);
    } else if (opts.continueTurn) {
      contextMessages = [
        ...workingMessages,
        {
          id: "continue-directive",
          chatId: chat.id,
          role: "user",
          activeIndex: 0,
          isPinned: false,
          orderIndex: 999999,
          createdAt: now,
          alternatives: [
            {
              id: "continue-alt",
              content: "[Continue naturally from your last message without repeating yourself.]",
              createdAt: now,
            },
          ],
        },
      ];
    } else if (opts.content?.trim()) {
      const nextOrder =
        workingMessages.length > 0
          ? workingMessages[workingMessages.length - 1].orderIndex + 1
          : 0;
      const userMsg: SerializedMessage = {
        id: generateId("msg"),
        chatId: chat.id,
        role: "user",
        orderIndex: nextOrder,
        activeIndex: 0,
        isPinned: false,
        createdAt: now,
        alternatives: [
          {
            id: generateId("alt"),
            content: opts.content.trim(),
            createdAt: now,
          },
        ],
        generatedImages: [],
      };
      workingMessages = [...workingMessages, userMsg];
      contextMessages = workingMessages;
      commitMessages(workingMessages);
    }

    const activeStyle: ChatStyle = chat.chatStyle || "natural";
    const { systemPrompt, turns, maxTokens, temperature, topP, topK } = composeRoleplayPrompt({
      character,
      persona: chat.persona ?? null,
      memories,
      memorySummaryOverride: chat.memorySummaryOverride,
      recentMessages: contextMessages,
      chatStyle: activeStyle,
      continueTurn: Boolean(opts.continueTurn),
      windowSize: 22,
    });

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/ai/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemPrompt,
          messages: turns,
          temperature,
          maxTokens,
          topP,
          topK,
          characterName: character.name,
          aiConfig,
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: "Stream failed" }));
        setBanner({
          type: err.code === "MISSING_API_KEY" ? "missing_key" : "error",
          title: err.code === "MISSING_API_KEY" ? "Gemini API Key Required" : "AI Connection Error",
          message: err.error || `Server returned HTTP ${res.status}`,
        });
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";
      let modelUsed = aiConfig.geminiModel;
      let refused = false;
      let refusalReason: string | undefined;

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
            if (eventType === "meta" && parsed.model) {
              modelUsed = parsed.model;
            } else if (eventType === "delta" && typeof parsed.text === "string") {
              accumulated += parsed.text;
              setStreamingText(accumulated);
            } else if (eventType === "rate_limit") {
              setBanner({
                type: "rate_limit",
                title: `Rate Limit Reached (${parsed.provider || "Gemini"})`,
                message: parsed.message,
                suggestion: "Wait a few seconds and retry—your chat is saved locally.",
              });
              return;
            } else if (eventType === "refusal") {
              refused = true;
              refusalReason = parsed.reason;
              setBanner({
                type: "refusal",
                title: "Upstream Safety Filter",
                message: parsed.reason,
                suggestion: parsed.suggestion,
              });
            } else if (eventType === "error") {
              setBanner({
                type: "error",
                title: "Provider Error",
                message: parsed.message || "Unexpected streaming error",
              });
              return;
            } else if (eventType === "done" && typeof parsed.content === "string") {
              accumulated = parsed.content;
              if (parsed.model) modelUsed = parsed.model;
            }
          } catch {
            // ignore malformed frame
          }
        }
      }

      if (!accumulated.trim() && !refused) return;

      const scenePrompts = extractScenePrompts(accumulated);
      const newAlt: MessageAlternative = {
        id: generateId("alt"),
        content:
          accumulated.trim() ||
          "[Generation paused by upstream content filter. Edit your message or retry.]",
        createdAt: new Date().toISOString(),
        model: modelUsed,
        blocked: refused,
        refusalReason,
        scenePrompt: scenePrompts[0],
      };

      if (targetMessage) {
        const next = workingMessages.map((m) =>
          m.id === targetMessage!.id
            ? {
                ...m,
                alternatives: [...m.alternatives, newAlt],
                activeIndex: m.alternatives.length,
              }
            : m
        );
        commitMessages(next);
      } else {
        const nextOrder =
          workingMessages.length > 0
            ? workingMessages[workingMessages.length - 1].orderIndex + 1
            : 0;
        const assistantMsg: SerializedMessage = {
          id: generateId("msg"),
          chatId: chat.id,
          role: "assistant",
          orderIndex: nextOrder,
          activeIndex: 0,
          isPinned: false,
          createdAt: new Date().toISOString(),
          alternatives: [newAlt],
          generatedImages: [],
        };
        commitMessages([...workingMessages, assistantMsg]);
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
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

  function handleSwipe(messageId: string, direction: "prev" | "next") {
    const next = messagesRef.current.map((m) => {
      if (m.id !== messageId) return m;
      const maxIdx = Math.max(0, m.alternatives.length - 1);
      const nextIdx =
        direction === "prev"
          ? Math.max(0, m.activeIndex - 1)
          : Math.min(maxIdx, m.activeIndex + 1);
      return { ...m, activeIndex: nextIdx };
    });
    commitMessages(next);
  }

  function handleSaveEdit(messageId: string) {
    if (!editDraft.trim()) return;
    const next = messagesRef.current.map((m) => {
      if (m.id !== messageId) return m;
      const alts = [...m.alternatives];
      const idx = Math.max(0, Math.min(alts.length - 1, m.activeIndex));
      if (alts[idx]) {
        alts[idx] = {
          ...alts[idx],
          content: editDraft.trim(),
          blocked: false,
          scenePrompt: extractScenePrompts(editDraft.trim())[0],
        };
      }
      return { ...m, alternatives: alts };
    });
    commitMessages(next);
    setEditingId(null);
  }

  function handleTogglePin(msg: SerializedMessage) {
    const nextPinned = !msg.isPinned;
    const next = messagesRef.current.map((m) =>
      m.id === msg.id ? { ...m, isPinned: nextPinned } : m
    );
    commitMessages(next);
    if (nextPinned) {
      const content = msg.alternatives[msg.activeIndex]?.content || "";
      if (content.trim()) onPinMemory(content.trim(), msg.orderIndex);
    }
  }

  function handleDeleteMessage(messageId: string) {
    commitMessages(messagesRef.current.filter((m) => m.id !== messageId));
  }

  function handleRewind(messageId: string) {
    const idx = messagesRef.current.findIndex((m) => m.id === messageId);
    if (idx === -1) return;
    commitMessages(messagesRef.current.slice(0, idx + 1));
  }

  function handleBranch(messageId: string) {
    const idx = messagesRef.current.findIndex((m) => m.id === messageId);
    if (idx === -1) return;
    const now = new Date().toISOString();
    const branchedId = generateId("chat");
    const copiedMessages = messagesRef.current.slice(0, idx + 1).map((m, i) => ({
      ...m,
      id: generateId("msg"),
      chatId: branchedId,
      orderIndex: i,
    }));
    const branched: SerializedChat = {
      ...chat,
      id: branchedId,
      title: `${chat.title} (Branch)`,
      parentChatId: chat.id,
      branchedFromMessageId: messageId,
      createdAt: now,
      updatedAt: now,
      messages: copiedMessages,
      _count: { messages: copiedMessages.length },
    };
    onBranchCreated(branched);
  }

  async function handleGenerateScene(msg: SerializedMessage, explicitPrompt?: string) {
    if (generatingSceneFor) return;
    const alt = msg.alternatives[msg.activeIndex] || msg.alternatives[0];
    const scenePrompt =
      explicitPrompt ||
      extractScenePrompts(alt?.content || "")[0] ||
      (alt?.content || "").replace(/\[scene:[^\]]+\]/gi, "").trim().slice(0, 260);

    if (!scenePrompt) return;

    const priorImage = [...messagesRef.current]
      .reverse()
      .flatMap((m) => m.generatedImages || [])[0];

    setGeneratingSceneFor(msg.id);
    setBanner(null);
    try {
      const res = await fetch("/api/ai/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          characterName: character.name,
          scenePrompt,
          priorScenePrompt: priorImage?.scenePrompt ?? null,
          visualAnchor: character.visualAnchor,
          aiConfig,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({
          type: res.status === 429 ? "rate_limit" : "error",
          title: res.status === 429 ? "Gemini Image Quota Limit" : "Scene Generation Failed",
          message: data.error || "Could not generate scene.",
        });
        return;
      }

      const img: SerializedGeneratedImage = {
        id: generateId("img"),
        characterId: character.id,
        chatId: chat.id,
        messageId: msg.id,
        scenePrompt,
        sceneHash: data.sceneHash || generateId("hash"),
        imageUrl: data.imageUrl,
        priorImageId: priorImage?.id ?? null,
        provider: data.provider || "gemini",
        status: "completed",
        createdAt: new Date().toISOString(),
      };

      onSceneGenerated(img);
      const next = messagesRef.current.map((m) =>
        m.id === msg.id
          ? { ...m, generatedImages: [img, ...(m.generatedImages || [])] }
          : m
      );
      commitMessages(next);
    } finally {
      setGeneratingSceneFor(null);
    }
  }

  const showWallpaper = Boolean(character.wallpaperUrl) && chat.showWallpaper !== false;

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#0a0a0e]">
      {/* Crisp Full-Brightness Auto-Fit No-Crop Per-Character Wallpaper (No Dimming/Dulling) */}
      {showWallpaper && character.wallpaperUrl && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#0a0a0e]">
          {/* Ambient blurred fill behind margins so no black bars appear on any screen ratio */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={character.wallpaperUrl}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-2xl"
          />
          {/* Full uncropped original-brightness photo fitted cleanly across mobile, tablet & desktop */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={character.wallpaperUrl}
            alt={`${character.name} wallpaper`}
            className="absolute inset-0 h-full w-full object-contain object-center opacity-100"
          />
        </div>
      )}

      {/* Sticky Glassmorphism Chat Header */}
      <header
        className={`relative z-20 flex items-center justify-between border-b px-3 py-2.5 backdrop-blur-md sm:px-5 ${
          showWallpaper
            ? "border-white/20 bg-black/25 shadow-lg"
            : "border-white/10 bg-[#101018]/88"
        }`}
      >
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
            className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-[#d4af63]/40 bg-[#0c0a10]"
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
              <div className="flex h-full w-full items-center justify-center text-[#d4af63]">
                <User className="h-5 w-5" />
              </div>
            )}
          </button>

          <div className="min-w-0">
            <button
              onClick={() => onViewProfile(character.id)}
              className="block truncate font-display text-base font-bold text-white hover:text-[#f0d8a8]"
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
                className="mt-0.5 w-48 rounded border border-[#d4af63]/50 bg-[#181822] px-1.5 py-0.5 text-xs text-white outline-none"
              />
            ) : (
              <button
                onClick={() => setEditingTitle(true)}
                className="flex items-center gap-1 truncate text-xs text-[#d4af63] hover:text-[#f0d8a8]"
                title="Click to rename chat"
              >
                <span className="truncate">{chat.title}</span>
                <Pencil className="h-3 w-3 shrink-0 opacity-60" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!isAiReady && (
            <button
              onClick={onOpenAiSetup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/25"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>Add Gemini Key</span>
            </button>
          )}

          {character.wallpaperUrl && (
            <button
              onClick={() =>
                onChatUpdated({
                  ...chat,
                  showWallpaper: !showWallpaper,
                  updatedAt: new Date().toISOString(),
                })
              }
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                showWallpaper
                  ? "border-white/20 bg-white/10 text-white hover:bg-white/20"
                  : "border-white/10 bg-white/5 text-[#a5a1b0] hover:text-white"
              }`}
              title={showWallpaper ? "Hide Wallpaper" : "Show Wallpaper"}
            >
              {showWallpaper ? (
                <Eye className="h-3.5 w-3.5 text-[#f0d8a8]" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" />
              )}
              <span className="hidden md:inline">
                {showWallpaper ? "Wallpaper" : "Hidden"}
              </span>
            </button>
          )}

          <button
            onClick={onToggleInspector}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition ${
              showInspector
                ? "border-[#d4af63]/50 bg-[#d4af63]/15 text-[#f0d8a8]"
                : "border-white/10 bg-white/5 text-[#c9c5d3] hover:text-white"
            }`}
            title="Toggle Character Inspector"
          >
            <PanelRight className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Inspector</span>
          </button>
        </div>
      </header>

      {/* Non-Blocking Banner */}
      {banner && (
        <div
          className={`relative z-20 mx-3 mt-3 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm backdrop-blur-md sm:mx-6 ${
            banner.type === "rate_limit" || banner.type === "missing_key"
              ? "border-amber-400/45 bg-[#2a2114]/92 text-[#f7e2b5]"
              : banner.type === "refusal"
              ? "border-[#d62d44]/45 bg-[#261217]/92 text-[#f3c2c8]"
              : "border-red-500/40 bg-[#241015]/92 text-red-200"
          }`}
        >
          <div className="flex items-start gap-2.5">
            {banner.type === "refusal" ? (
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#d62d44]" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            )}
            <div>
              <p className="font-semibold">{banner.title}</p>
              <p className="mt-0.5 text-xs opacity-90">{banner.message}</p>
              {banner.suggestion && (
                <p className="mt-1 text-xs opacity-75">{banner.suggestion}</p>
              )}
              {banner.type === "missing_key" && (
                <button
                  onClick={onOpenAiSetup}
                  className="mt-2 rounded-lg bg-[#b82235] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#cf283d]"
                >
                  Open Gemini API Setup
                </button>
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
      <div className="relative z-10 flex-1 overflow-y-auto px-3 py-5 sm:px-6">
        <div className="mx-auto max-w-3xl space-y-5 pb-4">
          {messages.length === 0 && !streaming && (
            <div
              className={`rounded-2xl border p-6 text-center backdrop-blur-xl ${
                showWallpaper
                  ? "border-white/20 bg-black/45 shadow-2xl"
                  : "border-white/10 bg-[#14141c]/85"
              }`}
            >
              <p className="font-display text-base font-semibold text-white">
                Start chatting with {character.name}
              </p>
              <p className="mt-1 text-sm text-[#d5d2de]">
                Type your first message below—replies stream live from Gemini AI.
              </p>
            </div>
          )}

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
            const isLastAssistant = !isUser && idx === messages.length - 1 && !streaming;
            const hasLaterTurns = idx < messages.length - 1;

            return (
              <div
                key={msg.id}
                onTouchStart={(e) => {
                  if (!isUser && altCount > 1) touchStartX.current = e.touches[0].clientX;
                }}
                onTouchEnd={(e) => {
                  if (!isUser && altCount > 1 && touchStartX.current !== null) {
                    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
                    if (deltaX > 55 && msg.activeIndex > 0) handleSwipe(msg.id, "prev");
                    else if (deltaX < -55 && msg.activeIndex < altCount - 1)
                      handleSwipe(msg.id, "next");
                    touchStartX.current = null;
                  }
                }}
                className={`group flex flex-col ${isUser ? "items-end" : "items-start"}`}
              >
                <div className="mb-1.5 flex items-center gap-2 px-1 text-xs">
                  <span
                    className={`font-semibold ${
                      showWallpaper
                        ? "rounded-full border border-white/15 bg-black/45 px-2.5 py-0.5 text-white backdrop-blur-md"
                        : "text-[#eceaf0]"
                    }`}
                  >
                    {isUser ? chat.persona?.name || "You" : character.name}
                  </span>
                  {msg.isPinned && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-black/45 px-2 py-0.5 text-[#f0d8a8] backdrop-blur-md">
                      <Pin className="h-3 w-3" /> Pinned
                    </span>
                  )}
                </div>

                <div
                  className={`relative max-w-[92%] rounded-2xl border px-5 py-3.5 text-[15px] leading-[1.68] shadow-lg sm:max-w-[85%] sm:text-[16px] ${
                    showWallpaper
                      ? isUser
                        ? "border-[#ff6b81]/35 bg-[#4a1224]/22 text-white shadow-black/25 backdrop-blur-[3px] [text-shadow:0_1px_4px_rgba(0,0,0,0.88)]"
                        : "border-white/25 bg-black/18 text-white shadow-black/25 backdrop-blur-[3px] [text-shadow:0_1px_4px_rgba(0,0,0,0.88)]"
                      : isUser
                      ? "border-[#b82235]/45 bg-[#2a1219]/90 text-[#f7f5f2] backdrop-blur-xl"
                      : "border-white/12 bg-[#14141c]/92 text-[#f2f0ed] backdrop-blur-xl"
                  }`}
                >
                  {editingId === msg.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={4}
                        value={editDraft}
                        onChange={(e) => setEditDraft(e.target.value)}
                        className="w-full min-w-[240px] rounded-xl border border-[#d4af63]/40 bg-[#0d0d13] p-2.5 text-[15px] text-white outline-none sm:min-w-[420px]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-[#a5a1b0]"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleSaveEdit(msg.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#b82235] px-3 py-1 text-xs text-white"
                        >
                          <Check className="h-3.5 w-3.5" /> Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <RoleplayText content={cleanText} streaming={isRegeneratingThis} />

                      {!isRegeneratingThis && sceneCues.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {sceneCues.map((cue, sIdx) => (
                            <div
                              key={sIdx}
                              className="flex flex-col gap-2 rounded-xl border border-[#d4af63]/25 bg-[#0e0e15]/90 p-3 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#d4af63]">
                                  <Sparkles className="h-3 w-3" /> Scene Cue
                                </p>
                                <p className="mt-0.5 text-xs text-[#d2cedb]">{cue}</p>
                              </div>
                              <button
                                onClick={() => handleGenerateScene(msg, cue)}
                                disabled={Boolean(generatingSceneFor)}
                                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#d4af63]/40 bg-[#d4af63]/15 px-3 py-1.5 text-xs font-medium text-[#f0d8a8] transition hover:bg-[#d4af63]/25 disabled:opacity-50"
                              >
                                <ImageIcon className="h-3.5 w-3.5" />
                                {generatingSceneFor === msg.id ? "Rendering..." : "Render Scene"}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {generatingSceneFor === msg.id && (
                        <div className="mt-3 aspect-video w-full animate-pulse rounded-xl border border-[#d4af63]/25 bg-[#161620] p-4">
                          <div className="flex h-full flex-col items-center justify-center gap-2 text-xs text-[#d4af63]">
                            <Sparkles className="h-5 w-5 animate-spin" />
                            <span>Generating photorealistic scene with Gemini...</span>
                          </div>
                        </div>
                      )}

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
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {!isRegeneratingThis && editingId !== msg.id && (
                  <div
                    className={`mt-1.5 flex flex-wrap items-center gap-1 text-xs ${
                      showWallpaper
                        ? "rounded-xl border border-white/15 bg-black/45 px-2 py-1 text-[#e6e2ee] backdrop-blur-xl"
                        : "px-1 text-[#a5a1b0]"
                    }`}
                  >
                    {!isUser && (
                      <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#12121a]/90 px-1.5 py-0.5">
                        <button
                          onClick={() => handleSwipe(msg.id, "prev")}
                          disabled={msg.activeIndex <= 0}
                          className="p-0.5 text-[#d5d2de] disabled:opacity-30"
                          title="Previous reply"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[28px] text-center text-[11px] text-[#d4af63]">
                          {msg.activeIndex + 1}/{Math.max(1, altCount)}
                        </span>
                        <button
                          onClick={() => handleSwipe(msg.id, "next")}
                          disabled={msg.activeIndex >= altCount - 1}
                          className="p-0.5 text-[#d5d2de] disabled:opacity-30"
                          title="Next reply"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => runStream({ regenerateMessageId: msg.id })}
                          disabled={streaming}
                          className={`ml-0.5 rounded p-0.5 transition hover:text-[#f0d8a8] ${
                            isLastAssistant ? "text-[#f0d8a8]" : "text-[#a5a1b0]"
                          }`}
                          title="Regenerate reply"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {!isUser && (
                      <button
                        onClick={() => handleSpeak(msg.id, cleanText)}
                        className={`rounded-md px-1.5 py-0.5 hover:bg-white/10 ${
                          speakingId === msg.id ? "text-[#d4af63]" : "hover:text-white"
                        }`}
                        title="Listen aloud"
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
                      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-white/10 hover:text-[#f0d8a8]"
                      title="Generate scene with Gemini"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Scene</span>
                    </button>

                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(cleanText);
                        setCopiedId(msg.id);
                        setTimeout(() => setCopiedId(null), 1400);
                      }}
                      className="rounded-md px-1.5 py-0.5 hover:bg-white/10 hover:text-white"
                      title="Copy"
                    >
                      {copiedId === msg.id ? (
                        <Check className="h-3.5 w-3.5 text-[#d4af63]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      onClick={() => {
                        setEditingId(msg.id);
                        setEditDraft(activeAlt?.content || "");
                      }}
                      className="rounded-md px-1.5 py-0.5 hover:bg-white/10 hover:text-white"
                      title="Edit"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>

                    <button
                      onClick={() => handleBranch(msg.id)}
                      className="rounded-md px-1.5 py-0.5 hover:bg-white/10 hover:text-[#f0d8a8]"
                      title="Branch into new thread"
                    >
                      <GitBranch className="h-3.5 w-3.5" />
                    </button>

                    {hasLaterTurns && (
                      <button
                        onClick={() => handleRewind(msg.id)}
                        className="rounded-md px-1.5 py-0.5 hover:bg-white/10 hover:text-[#f0d8a8]"
                        title="Rewind to here"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}

                    <button
                      onClick={() => handleTogglePin(msg)}
                      className={`rounded-md px-1.5 py-0.5 hover:bg-white/10 ${
                        msg.isPinned ? "text-[#d4af63]" : "hover:text-white"
                      }`}
                      title="Pin to memory"
                    >
                      <Pin className="h-3.5 w-3.5" />
                    </button>

                    <button
                      onClick={() => handleDeleteMessage(msg.id)}
                      className="rounded-md px-1.5 py-0.5 hover:bg-[#b82235]/20 hover:text-[#f2b5bd]"
                      title="Delete turn"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}

          {streaming && !regeneratingId && (
            <div className="flex flex-col items-start">
              <div className="mb-1.5 flex items-center gap-2 px-1 text-xs font-semibold text-[#eceaf0]">
                <span>{character.name}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#d4af63]/15 px-2 py-0.5 text-[11px] font-normal text-[#f0d8a8]">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#d4af63]" />
                  {streamingText
                    ? `typing • ${streamingText.trim().split(/\s+/).length} words`
                    : "thinking..."}
                </span>
              </div>
              <div
                className={`max-w-[92%] rounded-2xl border px-5 py-3.5 text-[15px] leading-[1.68] shadow-lg sm:max-w-[85%] sm:text-[16px] ${
                  showWallpaper
                    ? "border-[#d4af63]/40 bg-black/18 text-white backdrop-blur-[3px] [text-shadow:0_1px_4px_rgba(0,0,0,0.88)]"
                    : "border-[#d4af63]/30 bg-[#14141c]/94 text-[#f2f0ed] backdrop-blur-xl"
                }`}
              >
                <RoleplayText content={streamingText} streaming />
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Glassmorphism Composer */}
      <form
        onSubmit={handleSend}
        className={`relative z-20 border-t px-3 py-2.5 pb-20 backdrop-blur-md sm:px-6 md:pb-3 ${
          showWallpaper
            ? "border-white/20 bg-black/22"
            : "border-white/10 bg-[#101018]/92"
        }`}
      >
        {/* Character.AI-Style Quick Chat Style Switcher */}
        <div className="mx-auto mb-2 flex max-w-3xl items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1 overflow-x-auto">
            <span className="mr-1 hidden text-[10px] font-semibold uppercase tracking-wider text-[#9a91a4] sm:inline">
              Style
            </span>
            {(["short", "natural", "detailed", "brutal"] as ChatStyle[]).map((styleKey) => {
              const active = (chat.chatStyle || "natural") === styleKey;
              return (
                <button
                  key={styleKey}
                  type="button"
                  onClick={() =>
                    onChatUpdated({
                      ...chat,
                      chatStyle: styleKey,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  title={CHAT_STYLE_META[styleKey].description}
                  className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
                    active
                      ? styleKey === "brutal"
                        ? "border-[#d62d44]/70 bg-[#b82235]/30 text-[#ffd5dc]"
                        : "border-[#d4af63]/65 bg-[#d4af63]/20 text-[#f5dfb0]"
                      : "border-white/10 bg-white/5 text-[#a5a1b0] hover:border-white/20 hover:text-white"
                  }`}
                >
                  {CHAT_STYLE_META[styleKey].shortLabel}
                </button>
              );
            })}
          </div>
          <span className="hidden truncate text-[11px] text-[#8d8699] md:inline">
            {CHAT_STYLE_META[chat.chatStyle || "natural"].description}
          </span>
        </div>

        <div
          className={`mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border p-2 shadow-xl focus-within:border-[#d4af63]/65 ${
            showWallpaper
              ? "border-white/25 bg-black/25 backdrop-blur-md"
              : "border-white/15 bg-[#181822]/95 backdrop-blur-xl"
          }`}
        >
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

          {!streaming && !input.trim() && messages.length > 0 && (
            <button
              type="button"
              onClick={() => runStream({ continueTurn: true })}
              className="flex h-10 shrink-0 items-center gap-1 rounded-xl border border-[#d4af63]/30 bg-[#d4af63]/10 px-3 text-xs font-medium text-[#f0d8a8] hover:bg-[#d4af63]/20"
              title="Let character continue"
            >
              <FastForward className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Continue</span>
            </button>
          )}

          {streaming ? (
            <button
              type="button"
              onClick={handleStopStream}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#d62d44]/50 bg-[#b82235]/30 text-[#f2b5bd] hover:bg-[#b82235]/50"
              title="Stop streaming"
            >
              <Square className="h-4 w-4 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#b82235] text-white shadow-md shadow-[#b82235]/30 transition hover:bg-[#cf283d] disabled:opacity-40"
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

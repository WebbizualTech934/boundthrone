import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getLLMProvider } from "@/lib/llm";
import { serializeChat, serializeMessage } from "@/lib/serializers";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: chatId } = await context.params;
  const chat = await prisma.chat.findUnique({
    where: { id: chatId },
    include: {
      character: true,
      persona: true,
      messages: { orderBy: { orderIndex: "asc" } },
    },
  });

  if (!chat) {
    return NextResponse.json({ error: "Chat not found" }, { status: 404 });
  }

  const msgs = chat.messages.map(serializeMessage);
  const recentLines = msgs.slice(-16).map((m) => {
    const speaker =
      m.role === "user" ? chat.persona?.name || "User" : chat.character.name;
    const text = (m.alternatives[m.activeIndex]?.content || "")
      .replace(/\[scene:[^\]]+\]/gi, "")
      .trim();
    return `${speaker}: ${text}`;
  });

  const provider = getLLMProvider();
  let summary = "";

  if (provider.name === "mock") {
    const pinned = msgs.filter((m) => m.isPinned).length;
    const latestBeat = recentLines[recentLines.length - 1]?.slice(0, 180) || "";
    summary = [
      chat.character.memorySummary || `${chat.character.name} stands in ongoing confrontation with ${chat.persona?.name || "the petitioner"}.`,
      `Chronicle progress: ${msgs.length} turns recorded (${pinned} pinned).`,
      latestBeat ? `Most recent turn: ${latestBeat}` : "",
    ]
      .filter(Boolean)
      .join(" ");
  } else {
    const prompt = `Summarize the key events, oaths, injuries, power shifts, and emotional state in this dark fantasy roleplay into 3-4 concise sentences for persistent character memory:\n\n${recentLines.join("\n")}`;
    for await (const ev of provider.streamChat({
      systemPrompt:
        "You are a concise chronicle archivist summarizing fictional dark fantasy roleplay memory.",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      maxTokens: 240,
      characterName: chat.character.name,
    })) {
      if (ev.type === "delta") summary += ev.text;
      if (ev.type === "done" && ev.fullText) summary = ev.fullText;
    }
  }

  const finalSummary = summary.trim() || chat.memorySummaryOverride || chat.character.memorySummary;

  const updated = await prisma.chat.update({
    where: { id: chatId },
    data: { memorySummaryOverride: finalSummary },
    include: {
      character: { include: { visualAnchor: true } },
      persona: true,
      wallpaperOverride: true,
      messages: {
        orderBy: { orderIndex: "asc" },
        include: { generatedImages: { orderBy: { createdAt: "desc" } } },
      },
      _count: { select: { messages: true } },
    },
  });

  return NextResponse.json({
    summary: finalSummary,
    chat: serializeChat(updated),
  });
}

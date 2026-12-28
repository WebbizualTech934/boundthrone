import { NextResponse } from "next/server";
import { resolveChatProviders, streamWithFailover } from "@/lib/llm/resolve-chat-provider";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const lines: string[] = Array.isArray(body?.lines) ? body.lines : [];
    const characterName = String(body?.characterName || "Character");
    const cfg = body?.aiConfig || {};

    if (lines.length === 0) {
      return NextResponse.json({ summary: "" });
    }

    const providers = resolveChatProviders(cfg);
    if (providers.length === 0) {
      return NextResponse.json(
        { error: "Paste your OpenRouter or Groq API key in Admin & Stats first." },
        { status: 400 }
      );
    }

    let summary = "";
    for await (const ev of streamWithFailover(providers, {
      systemPrompt:
        "Summarize the key facts, relationship dynamics, and events from this chat into 3 concise sentences of plain modern English for persistent memory.",
      messages: [{ role: "user", content: lines.slice(-20).join("\n") }],
      temperature: 0.3,
      maxTokens: 220,
      characterName,
    })) {
      if (ev.type === "delta") summary += ev.text;
      if (ev.type === "done" && ev.fullText) summary = ev.fullText;
    }

    return NextResponse.json({ summary: summary.trim() });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to summarize memory" },
      { status: 500 }
    );
  }
}

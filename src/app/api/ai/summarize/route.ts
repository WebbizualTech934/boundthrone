import { NextResponse } from "next/server";
import { GeminiProvider } from "@/lib/llm/gemini";
import { OpenAICompatibleProvider } from "@/lib/llm/openai-compatible";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const lines: string[] = Array.isArray(body?.lines) ? body.lines : [];
    const characterName = String(body?.characterName || "Character");
    const cfg = body?.aiConfig || {};

    if (lines.length === 0) {
      return NextResponse.json({ summary: "" });
    }

    const providerType = cfg.provider === "openai-compatible" ? "openai-compatible" : "gemini";
    let provider;

    if (providerType === "openai-compatible") {
      const baseUrl = cfg.llmBaseUrl?.trim() || process.env.LLM_BASE_URL?.trim();
      if (!baseUrl) {
        return NextResponse.json({ error: "No AI endpoint configured." }, { status: 400 });
      }
      provider = new OpenAICompatibleProvider(baseUrl, cfg.llmApiKey || "", cfg.llmModel || "llama3.1:8b");
    } else {
      const apiKey = cfg.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return NextResponse.json({ error: "Paste your Gemini API key in Admin & Stats first." }, { status: 400 });
      }
      provider = new GeminiProvider(apiKey, cfg.geminiModel || "gemini-3.5-flash-lite");
    }

    let summary = "";
    for await (const ev of provider.streamChat({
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

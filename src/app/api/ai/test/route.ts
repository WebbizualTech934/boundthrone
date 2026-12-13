import { NextResponse } from "next/server";
import { GeminiProvider } from "@/lib/llm/gemini";
import { OpenAICompatibleProvider } from "@/lib/llm/openai-compatible";

export async function POST(req: Request) {
  const started = Date.now();
  try {
    const body = await req.json().catch(() => ({}));
    const providerType = body?.provider === "openai-compatible" ? "openai-compatible" : "gemini";

    let provider;
    if (providerType === "openai-compatible") {
      const baseUrl = body?.llmBaseUrl?.trim() || process.env.LLM_BASE_URL?.trim();
      if (!baseUrl) {
        return NextResponse.json(
          { ok: false, message: "Enter your OpenAI-compatible Base URL first." },
          { status: 400 }
        );
      }
      provider = new OpenAICompatibleProvider(
        baseUrl,
        body?.llmApiKey?.trim() || process.env.LLM_API_KEY?.trim() || "",
        body?.llmModel?.trim() || process.env.LLM_MODEL?.trim() || "llama3.1:8b"
      );
    } else {
      const apiKey = body?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return NextResponse.json(
          { ok: false, message: "Paste your Google Gemini API key first." },
          { status: 400 }
        );
      }
      const model =
        body?.geminiModel?.trim() || process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
      provider = new GeminiProvider(apiKey, model);
    }

    let preview = "";
    for await (const event of provider.streamChat({
      systemPrompt: "Reply in one short, natural modern sentence confirming you are online.",
      messages: [{ role: "user", content: "Hey, are you online?" }],
      temperature: 0.4,
      maxTokens: 60,
      characterName: "Assistant",
    })) {
      if (event.type === "delta") {
        preview += event.text;
        if (preview.length > 140) break;
      } else if (event.type === "rate_limit" || event.type === "error") {
        return NextResponse.json(
          {
            ok: false,
            provider: provider.name,
            model: provider.model,
            latencyMs: Date.now() - started,
            message: event.message,
          },
          { status: event.type === "rate_limit" ? 429 : 502 }
        );
      }
    }

    return NextResponse.json({
      ok: true,
      provider: provider.name,
      model: provider.model,
      latencyMs: Date.now() - started,
      preview: preview.trim(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        latencyMs: Date.now() - started,
        message: err instanceof Error ? err.message : "Connection test failed",
      },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { resolveChatProviders, streamWithFailover } from "@/lib/llm/resolve-chat-provider";

export async function POST(req: Request) {
  const started = Date.now();
  try {
    const body = await req.json().catch(() => ({}));
    const providers = resolveChatProviders(body);
    if (providers.length === 0) {
      return NextResponse.json(
        { ok: false, message: "Paste your OpenRouter or Groq API key first." },
        { status: 400 }
      );
    }

    let preview = "";
    let activeModel = providers[0].model;
    let activeProvider = providers[0].name;

    for await (const event of streamWithFailover(providers, {
      systemPrompt: "Reply in one short, blunt modern sentence confirming you are online.",
      messages: [{ role: "user", content: "Hey, are you online?" }],
      temperature: 0.4,
      maxTokens: 60,
      characterName: "Assistant",
    })) {
      if (event.activeModel) activeModel = event.activeModel;
      if (event.activeProvider) activeProvider = event.activeProvider;
      if (event.type === "delta") {
        preview += event.text;
        if (preview.length > 140) break;
      } else if (event.type === "rate_limit" || event.type === "error") {
        return NextResponse.json(
          {
            ok: false,
            provider: activeProvider,
            model: activeModel,
            latencyMs: Date.now() - started,
            message: event.message,
          },
          { status: event.type === "rate_limit" ? 429 : 502 }
        );
      }
    }

    return NextResponse.json({
      ok: true,
      provider: activeProvider,
      model: activeModel,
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

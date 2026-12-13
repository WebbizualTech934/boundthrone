import { NextResponse } from "next/server";
import { getLLMProvider } from "@/lib/llm";

export async function POST() {
  const provider = getLLMProvider();
  const started = Date.now();

  try {
    let preview = "";
    for await (const event of provider.streamChat({
      systemPrompt: "Respond with a single short dark-fantasy confirmation sentence.",
      messages: [{ role: "user", content: "Confirm connection to the Bound Throne." }],
      temperature: 0.3,
      maxTokens: 60,
      characterName: "Bound Throne",
    })) {
      if (event.type === "delta") {
        preview += event.text;
        if (preview.length > 140) break;
      } else if (event.type === "rate_limit") {
        return NextResponse.json(
          {
            ok: false,
            provider: provider.name,
            model: provider.model,
            latencyMs: Date.now() - started,
            message: event.message,
          },
          { status: 429 }
        );
      } else if (event.type === "error") {
        return NextResponse.json(
          {
            ok: false,
            provider: provider.name,
            model: provider.model,
            latencyMs: Date.now() - started,
            message: event.message,
          },
          { status: 502 }
        );
      }
    }

    return NextResponse.json({
      ok: true,
      provider: provider.name,
      model: provider.model,
      latencyMs: Date.now() - started,
      preview: preview.replace(/\[scene:[^\]]+\]/gi, "").trim(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        provider: provider.name,
        model: provider.model,
        latencyMs: Date.now() - started,
        message: err instanceof Error ? err.message : "Connection test failed",
      },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { GeminiProvider } from "@/lib/llm/gemini";
import { OpenAICompatibleProvider } from "@/lib/llm/openai-compatible";
import { ChatTurn, LLMProvider } from "@/lib/llm/types";

const aiStreamSchema = z.object({
  systemPrompt: z.string(),
  messages: z.array(
    z.object({
      role: z.enum(["system", "user", "assistant"]),
      content: z.string(),
    })
  ),
  temperature: z.number().min(0).max(1.5).optional().default(0.88),
  maxTokens: z.number().int().min(64).max(4096).optional().default(800),
  topP: z.number().min(0.1).max(1).optional(),
  topK: z.number().int().min(1).max(100).optional(),
  characterName: z.string().optional().default("Character"),
  aiConfig: z
    .object({
      provider: z.enum(["gemini", "openai-compatible"]).optional(),
      geminiApiKey: z.string().optional(),
      geminiModel: z.string().optional(),
      llmBaseUrl: z.string().optional(),
      llmApiKey: z.string().optional(),
      llmModel: z.string().optional(),
    })
    .optional(),
});

function sseChunk(event: string, data: unknown): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function resolveProvider(cfg?: z.infer<typeof aiStreamSchema>["aiConfig"]): LLMProvider | null {
  const providerType = cfg?.provider || (process.env.LLM_PROVIDER === "openai-compatible" ? "openai-compatible" : "gemini");

  if (providerType === "openai-compatible") {
    const baseUrl = cfg?.llmBaseUrl?.trim() || process.env.LLM_BASE_URL?.trim();
    if (!baseUrl) return null;
    return new OpenAICompatibleProvider(
      baseUrl,
      cfg?.llmApiKey?.trim() || process.env.LLM_API_KEY?.trim() || "",
      cfg?.llmModel?.trim() || process.env.LLM_MODEL?.trim() || "llama3.1:8b"
    );
  }

  const apiKey = cfg?.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const model = cfg?.geminiModel?.trim() || process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  return new GeminiProvider(apiKey, model);
}

export async function POST(req: Request) {
  let body: z.infer<typeof aiStreamSchema>;
  try {
    body = aiStreamSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid chat request payload" }, { status: 400 });
  }

  const provider = resolveProvider(body.aiConfig);
  if (!provider) {
    return NextResponse.json(
      {
        error: "No AI API key configured. Open Admin & Stats and paste your Google Gemini API key to chat live.",
        code: "MISSING_API_KEY",
      },
      { status: 400 }
    );
  }

  const turns: ChatTurn[] = body.messages.filter((m) => m.content.trim().length > 0);

  const stream = new ReadableStream({
    async start(controller) {
      try {
        controller.enqueue(
          sseChunk("meta", {
            provider: provider.name,
            model: provider.model,
          })
        );

        let fullText = "";

        for await (const event of provider.streamChat({
          systemPrompt: body.systemPrompt,
          messages: turns,
          temperature: body.temperature,
          maxTokens: body.maxTokens,
          topP: body.topP,
          topK: body.topK,
          characterName: body.characterName,
          signal: req.signal,
        })) {
          if (event.type === "delta") {
            fullText += event.text;
            controller.enqueue(sseChunk("delta", { text: event.text }));
          } else if (event.type === "rate_limit") {
            controller.enqueue(sseChunk("rate_limit", event));
            controller.close();
            return;
          } else if (event.type === "refusal") {
            controller.enqueue(sseChunk("refusal", event));
            controller.close();
            return;
          } else if (event.type === "error") {
            controller.enqueue(sseChunk("error", event));
            controller.close();
            return;
          } else if (event.type === "done") {
            fullText = event.fullText || fullText;
          }
        }

        controller.enqueue(
          sseChunk("done", {
            content: fullText.trim() || "...",
            model: provider.model,
          })
        );
        controller.close();
      } catch (err) {
        controller.enqueue(
          sseChunk("error", {
            message: err instanceof Error ? err.message : "Streaming interrupted",
            provider: provider.name,
          })
        );
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

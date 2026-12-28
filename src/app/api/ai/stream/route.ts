import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveChatProviders, streamWithFailover } from "@/lib/llm/resolve-chat-provider";
import { ChatTurn } from "@/lib/llm/types";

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
      groqApiKey: z.string().optional(),
    })
    .optional(),
});

function sseChunk(event: string, data: unknown): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function POST(req: Request) {
  let body: z.infer<typeof aiStreamSchema>;
  try {
    body = aiStreamSchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid chat request payload" }, { status: 400 });
  }

  const providers = resolveChatProviders(body.aiConfig);
  if (providers.length === 0) {
    return NextResponse.json(
      {
        error:
          "No AI API key configured. Open Admin & Stats and paste your free OpenRouter or Groq API key to chat live.",
        code: "MISSING_API_KEY",
      },
      { status: 400 }
    );
  }

  const primary = providers[0];
  const turns: ChatTurn[] = body.messages.filter((m) => m.content.trim().length > 0);

  const stream = new ReadableStream({
    async start(controller) {
      try {
        controller.enqueue(
          sseChunk("meta", {
            provider: primary.name,
            model: primary.model,
          })
        );

        let fullText = "";
        let modelUsed = primary.model;

        for await (const event of streamWithFailover(providers, {
          systemPrompt: body.systemPrompt,
          messages: turns,
          temperature: body.temperature,
          maxTokens: body.maxTokens,
          topP: body.topP,
          topK: body.topK,
          characterName: body.characterName,
          signal: req.signal,
        })) {
          if (event.activeModel) modelUsed = event.activeModel;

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
            model: modelUsed,
          })
        );
        controller.close();
      } catch (err) {
        controller.enqueue(
          sseChunk("error", {
            message: err instanceof Error ? err.message : "Streaming interrupted",
            provider: primary.name,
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

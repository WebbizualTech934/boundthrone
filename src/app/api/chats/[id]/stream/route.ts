import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { emitWorkspaceEvent } from "@/lib/events/bus";
import { getLLMProvider } from "@/lib/llm";
import { composeRoleplayPrompt } from "@/lib/prompt/composer";
import {
  serializeCharacter,
  serializeMemory,
  serializeMessage,
  serializePersona,
} from "@/lib/serializers";
import { MessageAlternative, extractScenePrompts, safeJsonParse } from "@/lib/types";

const streamBodySchema = z.object({
  content: z.string().optional(),
  regenerateMessageId: z.string().optional(),
  continueTurn: z.boolean().optional(),
});

function sseChunk(event: string, data: unknown): Uint8Array {
  const encoder = new TextEncoder();
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: chatId } = await context.params;
  let parsedBody: z.infer<typeof streamBodySchema>;

  try {
    parsedBody = streamBodySchema.parse(await req.json());
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const chat = await prisma.chat.findUnique({
    where: { id: chatId },
    include: {
      character: { include: { visualAnchor: true } },
      persona: true,
      messages: { orderBy: { orderIndex: "asc" } },
    },
  });

  if (!chat) {
    return NextResponse.json({ error: "Chat not found" }, { status: 404 });
  }

  const memories = await prisma.memory.findMany({
    where: {
      characterId: chat.characterId,
      isActive: true,
      OR: [{ chatId: null }, { chatId: chat.id }],
    },
    orderBy: { createdAt: "desc" },
  });

  let userMessageRecord = null;
  let targetAssistantMessage = null;
  let contextMessages = chat.messages.map(serializeMessage);

  if (parsedBody.regenerateMessageId) {
    const idx = chat.messages.findIndex((m) => m.id === parsedBody.regenerateMessageId);
    if (idx === -1 || chat.messages[idx].role !== "assistant") {
      return NextResponse.json(
        { error: "Target assistant message not found for regeneration" },
        { status: 404 }
      );
    }
    targetAssistantMessage = chat.messages[idx];
    // Context is everything strictly before the assistant message being regenerated
    contextMessages = chat.messages.slice(0, idx).map(serializeMessage);
  } else if (parsedBody.continueTurn) {
    // Character.ai-style "Continue" turn without creating a new user message
    contextMessages = [
      ...contextMessages,
      {
        id: "continue-directive",
        chatId: chat.id,
        role: "user",
        activeIndex: 0,
        isPinned: false,
        orderIndex: 999999,
        createdAt: new Date().toISOString(),
        alternatives: [
          {
            id: "continue-alt",
            content:
              "[Continue the scene seamlessly from the previous turn, deepening the tension and action without repeating yourself.]",
            createdAt: new Date().toISOString(),
          },
        ],
      },
    ];
  } else {
    const userText = parsedBody.content?.trim();
    if (!userText) {
      return NextResponse.json({ error: "Message content is required" }, { status: 400 });
    }

    const nextOrder =
      chat.messages.length > 0
        ? chat.messages[chat.messages.length - 1].orderIndex + 1
        : 0;

    userMessageRecord = await prisma.message.create({
      data: {
        chatId: chat.id,
        role: "user",
        orderIndex: nextOrder,
        activeIndex: 0,
        alternatives: JSON.stringify([
          {
            id: crypto.randomUUID(),
            content: userText,
            createdAt: new Date().toISOString(),
          },
        ]),
      },
    });

    contextMessages = [...contextMessages, serializeMessage(userMessageRecord)];
  }

  const serializedChar = serializeCharacter(chat.character);
  const { systemPrompt, turns, maxTokens, temperature, topP, topK } = composeRoleplayPrompt({
    character: serializedChar,
    persona: chat.persona ? serializePersona(chat.persona) : null,
    memories: memories.map(serializeMemory),
    memorySummaryOverride: chat.memorySummaryOverride,
    recentMessages: contextMessages,
    windowSize: 22,
  });

  const provider = getLLMProvider();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        if (userMessageRecord) {
          controller.enqueue(
            sseChunk("user_message", {
              message: serializeMessage(userMessageRecord),
            })
          );
        }

        controller.enqueue(
          sseChunk("meta", {
            provider: provider.name,
            model: provider.model,
            regeneratingMessageId: targetAssistantMessage?.id ?? null,
          })
        );

        let accumulated = "";
        let finalModel = provider.model;
        let blocked = false;
        let refusalReason: string | undefined;

        for await (const event of provider.streamChat({
          systemPrompt,
          messages: turns,
          temperature,
          maxTokens,
          topP,
          topK,
          characterName: serializedChar.name,
          archetype: serializedChar.archetype,
          signal: req.signal,
        })) {
          if (event.type === "delta") {
            accumulated += event.text;
            controller.enqueue(sseChunk("delta", { text: event.text }));
          } else if (event.type === "rate_limit") {
            controller.enqueue(sseChunk("rate_limit", event));
            controller.close();
            return;
          } else if (event.type === "refusal") {
            blocked = true;
            refusalReason = event.reason;
            finalModel = event.model;
            controller.enqueue(sseChunk("refusal", event));
            break;
          } else if (event.type === "error") {
            controller.enqueue(sseChunk("error", event));
            controller.close();
            return;
          } else if (event.type === "done") {
            accumulated = event.fullText || accumulated;
            finalModel = event.model;
          }
        }

        const scenePrompts = extractScenePrompts(accumulated);
        const newAlternative: MessageAlternative = {
          id: crypto.randomUUID(),
          content:
            accumulated.trim() ||
            (blocked
              ? "[Generation paused by upstream content policy. Edit your last turn, adjust Tone Controls, or swipe to retry.]"
              : "..."),
          createdAt: new Date().toISOString(),
          model: finalModel,
          blocked,
          refusalReason,
          scenePrompt: scenePrompts[0],
        };

        let savedAssistantMessage;

        if (targetAssistantMessage) {
          const existingAlts = safeJsonParse<MessageAlternative[]>(
            targetAssistantMessage.alternatives,
            []
          );
          const updatedAlts = [...existingAlts, newAlternative];
          savedAssistantMessage = await prisma.message.update({
            where: { id: targetAssistantMessage.id },
            data: {
              alternatives: JSON.stringify(updatedAlts),
              activeIndex: updatedAlts.length - 1,
            },
            include: { generatedImages: { orderBy: { createdAt: "desc" } } },
          });
        } else {
          const latestMsg = await prisma.message.findFirst({
            where: { chatId: chat.id },
            orderBy: { orderIndex: "desc" },
          });
          const nextOrder = latestMsg ? latestMsg.orderIndex + 1 : 0;

          savedAssistantMessage = await prisma.message.create({
            data: {
              chatId: chat.id,
              role: "assistant",
              orderIndex: nextOrder,
              activeIndex: 0,
              alternatives: JSON.stringify([newAlternative]),
            },
            include: { generatedImages: { orderBy: { createdAt: "desc" } } },
          });
        }

        await prisma.chat.update({
          where: { id: chat.id },
          data: { updatedAt: new Date() },
        });

        emitWorkspaceEvent("chat_updated", { chatId: chat.id });
        emitWorkspaceEvent("stats_updated");

        controller.enqueue(
          sseChunk("done", {
            message: serializeMessage(savedAssistantMessage),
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


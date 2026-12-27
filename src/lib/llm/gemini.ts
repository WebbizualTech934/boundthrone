import { LLMProvider, LLMStreamEvent, LLMStreamParams } from "./types";

export class GeminiProvider implements LLMProvider {
  readonly name = "gemini";
  readonly model: string;
  private apiKey: string;

  constructor(apiKey: string, model?: string) {
    this.apiKey = apiKey;
    this.model = model || process.env.GEMINI_MODEL || "gemini-2.5-flash";
  }

  async *streamChat(params: LLMStreamParams): AsyncIterable<LLMStreamEvent> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model
    )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(this.apiKey)}`;

    // Merge adjacent same-role turns so Gemini always receives valid alternating user/model turns
    const contents: { role: "user" | "model"; parts: { text: string }[] }[] = [];
    for (const m of params.messages) {
      if (m.role === "system" || !m.content.trim()) continue;
      const geminiRole: "user" | "model" = m.role === "assistant" ? "model" : "user";
      const prev = contents[contents.length - 1];
      if (prev && prev.role === geminiRole) {
        prev.parts[0].text += `\n\n${m.content}`;
      } else {
        contents.push({
          role: geminiRole,
          parts: [{ text: m.content }],
        });
      }
    }

    const generationConfig: Record<string, number> = {
      temperature: params.temperature,
      maxOutputTokens: params.maxTokens,
    };
    if (typeof params.topP === "number") generationConfig.topP = params.topP;
    if (typeof params.topK === "number") generationConfig.topK = params.topK;

    const body = {
      systemInstruction: {
        parts: [{ text: params.systemPrompt }],
      },
      contents,
      safetySettings: [
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_CIVIC_INTEGRITY", threshold: "BLOCK_NONE" },
      ],
      generationConfig,
    };

    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: params.signal,
      });
    } catch (err) {
      yield {
        type: "error",
        provider: this.name,
        message: err instanceof Error ? err.message : "Failed to reach Gemini API.",
      };
      return;
    }

    if (response.status === 429) {
      const retryHeader = response.headers.get("retry-after");
      yield {
        type: "rate_limit",
        provider: this.name,
        retryAfterSeconds: retryHeader ? Number.parseInt(retryHeader, 10) || 30 : 30,
        message:
          "Gemini API quota or rate limit reached (HTTP 429). Wait a moment, swipe later, or switch to a local OpenAI-compatible endpoint in .env.",
      };
      return;
    }

    if (!response.ok || !response.body) {
      const errText = await response.text().catch(() => "");
      yield {
        type: "error",
        provider: this.name,
        message: `Gemini API error (${response.status}): ${errText.slice(0, 260) || response.statusText}`,
      };
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;

          try {
            const parsed = JSON.parse(payload);
            const blockReason = parsed?.promptFeedback?.blockReason;
            if (blockReason) {
              yield {
                type: "refusal",
                model: this.model,
                reason: `Upstream safety filter blocked this turn (${blockReason}).`,
                suggestion:
                  "Try softening explicit phrasing, adjusting the character's Tone Controls, or editing your last message.",
              };
              return;
            }

            const candidate = parsed?.candidates?.[0];
            const finishReason = candidate?.finishReason;
            if (
              finishReason === "SAFETY" ||
              finishReason === "PROHIBITED_CONTENT" ||
              finishReason === "RECITATION"
            ) {
              yield {
                type: "refusal",
                model: this.model,
                reason: `Generation paused by upstream provider policy (${finishReason}).`,
                suggestion:
                  "You can edit your prompt, lower Visceral Combat intensity in the inspector, or retry with a different framing.",
              };
              return;
            }

            const parts = candidate?.content?.parts;
            if (Array.isArray(parts)) {
              for (const part of parts) {
                if (typeof part?.text === "string" && part.text.length > 0) {
                  fullText += part.text;
                  yield { type: "delta", text: part.text };
                }
              }
            }
          } catch {
            // Skip malformed SSE chunk
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    yield { type: "done", fullText, model: this.model };
  }
}


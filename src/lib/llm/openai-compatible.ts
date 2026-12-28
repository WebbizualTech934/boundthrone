import { LLMProvider, LLMStreamEvent, LLMStreamParams } from "./types";

export class OpenAICompatibleProvider implements LLMProvider {
  readonly name = "openai-compatible";
  readonly model: string;
  private baseUrl: string;
  private apiKey: string;

  constructor(baseUrl: string, apiKey?: string, model?: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.apiKey = apiKey || "";
    this.model =
      model || process.env.LLM_MODEL || "deepseek/deepseek-chat-v3-0324:free";
  }

  async *streamChat(params: LLMStreamParams): AsyncIterable<LLMStreamEvent> {
    const url = `${this.baseUrl}/chat/completions`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }
    if (this.baseUrl.includes("openrouter.ai")) {
      headers["HTTP-Referer"] = "https://boundthrone.netlify.app";
      headers["X-Title"] = "Bound Throne";
    }

    const body: Record<string, unknown> = {
      model: this.model,
      stream: true,
      temperature: params.temperature,
      top_p: params.topP ?? 0.93,
      max_tokens: params.maxTokens,
      frequency_penalty: 0.35,
      presence_penalty: 0.25,
      messages: [
        { role: "system", content: params.systemPrompt },
        ...params.messages.map((m) => ({ role: m.role, content: m.content })),
      ],
    };

    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: params.signal,
      });
    } catch (err) {
      yield {
        type: "error",
        provider: this.name,
        message:
          err instanceof Error
            ? `Unable to reach ${this.baseUrl}: ${err.message}`
            : "Failed to connect to OpenAI-compatible endpoint.",
      };
      return;
    }

    if (response.status === 429) {
      const retryHeader = response.headers.get("retry-after");
      yield {
        type: "rate_limit",
        provider: this.name,
        retryAfterSeconds: retryHeader ? Number.parseInt(retryHeader, 10) || 20 : 20,
        message:
          "Free model rate limit hit (HTTP 429). Wait a few seconds or switch to another free preset (Hermes 3 / Mistral / Groq) in Admin & Stats.",
      };
      return;
    }

    if (!response.ok || !response.body) {
      const errText = await response.text().catch(() => "");
      yield {
        type: "error",
        provider: this.name,
        message: `Endpoint error (${response.status}): ${errText.slice(0, 280) || response.statusText}`,
      };
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";
    let inThinkBlock = false;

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
            const choice = parsed?.choices?.[0];
            if (choice?.finish_reason === "content_filter") {
              yield {
                type: "refusal",
                model: this.model,
                reason: "Upstream model stopped generation due to content policy.",
                suggestion:
                  "Try switching to Hermes 3 or DeepSeek V3 in Admin & Stats, or rephrase the last turn.",
              };
              return;
            }
            let delta = choice?.delta?.content;
            if (typeof delta === "string" && delta.length > 0) {
              // Strip <think>...</think> reasoning tags if emitted by reasoning models
              if (delta.includes("<think>")) {
                inThinkBlock = true;
                delta = delta.replace(/<think>[\s\S]*?(?:<\/think>|$)/g, "");
              }
              if (inThinkBlock) {
                if (delta.includes("</think>")) {
                  inThinkBlock = false;
                  delta = delta.slice(delta.indexOf("</think>") + 8);
                } else {
                  delta = "";
                }
              }
              if (delta.length > 0) {
                fullText += delta;
                yield { type: "delta", text: delta };
              }
            }
          } catch {
            // Skip malformed SSE line
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    yield { type: "done", fullText: fullText.trim(), model: this.model };
  }
}

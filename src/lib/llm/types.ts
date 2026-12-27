export interface ChatTurn {
  role: "system" | "user" | "assistant";
  content: string;
}

export type LLMStreamEvent =
  | { type: "delta"; text: string }
  | { type: "done"; fullText: string; model: string }
  | { type: "refusal"; reason: string; suggestion: string; model: string }
  | { type: "rate_limit"; retryAfterSeconds?: number; message: string; provider: string }
  | { type: "error"; message: string; provider: string };

export interface LLMStreamParams {
  systemPrompt: string;
  messages: ChatTurn[];
  temperature: number;
  maxTokens: number;
  topP?: number;
  topK?: number;
  characterName: string;
  archetype?: string;
  signal?: AbortSignal;
}

export interface LLMProvider {
  readonly name: string;
  readonly model: string;
  streamChat(params: LLMStreamParams): AsyncIterable<LLMStreamEvent>;
}


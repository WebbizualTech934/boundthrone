import { LLMProvider, LLMStreamEvent, LLMStreamParams } from "./types";

const MODERN_OPENINGS = [
  "*Rain taps lightly against the floor-to-ceiling glass. For a few seconds, nobody says a word.*",
  "*The room goes quiet except for the low hum of the city twenty floors below.*",
  "*They set their phone face-down on the table and look straight at you without blinking.*",
  "*A slow breath, shoulders relaxed, eyes locked on yours as the tension in the room climbs.*",
  "*They take half a step closer, close enough that you can't look away without making it obvious.*",
];

const MODERN_BEATS = [
  (name: string, excerpt: string) =>
    `*${name} leans back slightly, studying your face.* "Seriously?" *Their voice stays calm, almost quiet.* "You walked in here and said '${excerpt}' like you actually thought I'd let that slide."`,
  (name: string, excerpt: string) =>
    `*${name} gives a short, humorless laugh and shakes their head.* "Look at me when you say that. '${excerpt}'—that's easy to say when you're standing by the door. Let's see if you still mean it five minutes from now."`,
  (name: string, excerpt: string) =>
    `*${name} doesn't raise their voice at all, which somehow makes it worse.* "Alright. '${excerpt}'. Fair enough. Then stay right there and back it up, because I'm done hearing excuses."`,
  (name: string, excerpt: string) =>
    `*${name} taps their fingers once against the desk, expression completely unreadable.* "You think you have leverage here? Say '${excerpt}' one more time and watch how fast the rules change."`,
];

const MODERN_CLOSERS = [
  "*They wait in silence, letting the weight of the moment sit right between you.*",
  "*Their gaze drops for a split second, then snaps right back to your eyes.*",
  "*Neither of you moves first. Your call.*",
];

const MODERN_SCENE_CUES = [
  "Photorealistic 35mm cinema still of a tense late-night confrontation in a dark modern glass penthouse, city lights blurred through rain on the window",
  "Candid photorealistic close-up in a dimly lit modern concrete training gym, warm overhead spotlight casting sharp shadows, tense eye contact",
  "Moody 2026 nocturnal street shot outside a rain-slicked downtown building, soft amber streetlamp reflections on dark asphalt",
  "Photorealistic medium shot in a quiet modern walnut-and-leather private office at midnight, low warm desk lamp glow, intense stillness",
];

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class MockDarkFantasyProvider implements LLMProvider {
  readonly name = "mock";
  readonly model = "local-2026-human-mock";

  async *streamChat(params: LLMStreamParams): AsyncIterable<LLMStreamEvent> {
    const lastUser = [...params.messages].reverse().find((m) => m.role === "user");
    const rawExcerpt = (lastUser?.content || "your silence").trim().replace(/\s+/g, " ");
    const isContinue = rawExcerpt.startsWith("[Continue the scene");
    const excerpt = isContinue
      ? "saying nothing"
      : rawExcerpt.length > 56
      ? `${rawExcerpt.slice(0, 53)}...`
      : rawExcerpt;

    if (rawExcerpt.toLowerCase().includes("[test:429]")) {
      yield {
        type: "rate_limit",
        provider: this.name,
        retryAfterSeconds: 15,
        message:
          "Simulated HTTP 429 rate-limit banner. Your drafts and chat history remain unlocked—retry whenever ready.",
      };
      return;
    }

    if (rawExcerpt.toLowerCase().includes("[test:refusal]")) {
      yield {
        type: "refusal",
        model: this.model,
        reason: "Simulated upstream provider safety refusal.",
        suggestion:
          "The stream degraded gracefully without crashing. Edit your message, tweak Tone Controls, or swipe to retry.",
      };
      return;
    }

    const seedIndex = Math.floor(Math.random() * 1000);
    const opening = MODERN_OPENINGS[seedIndex % MODERN_OPENINGS.length];
    const beat = MODERN_BEATS[seedIndex % MODERN_BEATS.length](
      params.characterName,
      excerpt
    );
    const closer = MODERN_CLOSERS[seedIndex % MODERN_CLOSERS.length];
    const sceneCue = MODERN_SCENE_CUES[seedIndex % MODERN_SCENE_CUES.length];

    const fullText = `${opening}\n\n${beat}\n\n${closer}\n\n[scene: ${sceneCue}]`;
    const tokens = fullText.split(/(\s+)/);

    for (const token of tokens) {
      if (params.signal?.aborted) return;
      yield { type: "delta", text: token };
      await delay(12);
    }

    yield { type: "done", fullText, model: this.model };
  }
}

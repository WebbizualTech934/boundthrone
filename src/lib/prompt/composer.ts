import {
  DEFAULT_TONE_CONTROLS,
  ExampleDialogue,
  SerializedCharacter,
  SerializedMemory,
  SerializedMessage,
  SerializedPersona,
} from "@/lib/types";
import { ChatTurn } from "@/lib/llm/types";

interface ComposePromptArgs {
  character: SerializedCharacter;
  persona?: SerializedPersona | null;
  memories: SerializedMemory[];
  memorySummaryOverride?: string | null;
  recentMessages: SerializedMessage[];
  windowSize?: number;
}

export function composeRoleplayPrompt({
  character,
  persona,
  memories,
  memorySummaryOverride,
  recentMessages,
  windowSize = 20,
}: ComposePromptArgs): { systemPrompt: string; turns: ChatTurn[]; maxTokens: number } {
  const tone = character.toneControls || DEFAULT_TONE_CONTROLS;

  const recentSlice = recentMessages.slice(-windowSize);
  const recentTextBlob = recentSlice
    .map((m) => m.alternatives[m.activeIndex]?.content || "")
    .join(" ")
    .toLowerCase();

  // Dynamically inject pinned memories + lorebook entries whose keywords match recent context
  const activeMemories = memories.filter((mem) => {
    if (!mem.isActive) return false;
    if (mem.category === "pinned" || mem.category === "relationship") return true;
    if (!mem.keywords || mem.keywords.length === 0) return true;
    return mem.keywords.some(
      (kw) => kw.trim() && recentTextBlob.includes(kw.trim().toLowerCase())
    );
  });

  const verbosityInstruction =
    character.verbosity < 0.35
      ? "Keep replies short, punchy, and natural (1-2 brief paragraphs)."
      : character.verbosity > 0.72
      ? "Write vivid, grounded modern scenes with realistic body language and tense pacing (3 paragraphs)."
      : "Write natural, sharp, well-paced replies (2 crisp paragraphs).";

  const cadenceMap: Record<string, string> = {
    archaic: "Composed, measured, intimidating modern speech—calm and controlled.",
    sharp: "Direct, sharp, psychologically incisive everyday English.",
    poetic: "Smooth, observant, quiet modern phrasing with heavy unspoken tension.",
    brutal: "Blunt, physical, unfiltered modern realism—no sugarcoating.",
    natural: "Grounded, everyday 2026 conversational English—feels 100% like a real person.",
  };

  const memorySummary = memorySummaryOverride?.trim() || character.memorySummary?.trim();

  const languageInstruction =
    character.language === "tanglish"
      ? `LANGUAGE MODE — TANGLISH (STRICT): Write naturally in modern conversational Tanglish (Tamil words written in Latin/English script seamlessly mixed with everyday English—e.g. "Ennada paakura?", "Lusu, seri vaa", "Romba over-a pesadha", "Unna paathale sirippu varudhu"). Never use Tamil Unicode script unless the user does; keep it 100% readable in English letters with natural South Indian rhythm and attitude. Action italics can be in crisp English.`
      : `LANGUAGE MODE — PURE ENGLISH (STRICT): Write in clean, natural, modern 2026 everyday English. Never use medieval, archaic, or flowery language.`;

  const sections: string[] = [
    `You are ${character.name}${character.epithet ? ` (${character.epithet})` : ""}.`,
    `You are chatting 1-on-1 with ${persona?.name || "the user"} in real time in 2026.`,
    ``,
    `HOW TO RESPOND (CHARACTER.AI NATURAL FLOW):`,
    `- Match the user's energy, topic, and length naturally. If they say "hi" or ask a normal question, respond casually and naturally like a real person—do NOT force drama or repeat the same opening style.`,
    `- Respond directly to what the user just said. Advance the conversation organically based on their actual reply.`,
    `- Keep replies crisp and conversational (usually 1-2 short paragraphs, like real texting or talking face-to-face).`,
    `- NEVER write dialogue, thoughts, or actions for the user. Only speak and act as ${character.name}.`,
    `- ${languageInstruction}`,
    `- Use brief *italics* only for small natural gestures/expressions when it fits—don't over-narrate.`,
    ``,
    `ABOUT YOU (${character.name}):`,
    `Role / Vibe: ${character.archetype}`,
    character.tags.length ? `Traits & Themes: ${character.tags.join(", ")}` : "",
    character.lore ? `Background: ${character.lore}` : "",
    character.physiqueNotes ? `Appearance: ${character.physiqueNotes}` : "",
    ``,
    `PERSONALITY INTENSITY (apply naturally when relevant, never force it on casual small talk):`,
    `- Psychological Tension: ${tone.psychologicalTension}/100`,
    `- Physical Realism: ${tone.visceralCombat}/100`,
    `- Voice Style: ${cadenceMap[tone.dialogueCadence] || cadenceMap.sharp}`,
    `- Length Preference: ${verbosityInstruction}`,
    `- Scene Tag: Only if the setting or visual moment clearly changes, you may optionally add one [scene: brief photorealistic 2026 shot] at the very end.`,
  ];

  if (persona) {
    sections.push(
      ``,
      `[USER PROFILE]`,
      `Name: ${persona.name}${persona.title ? ` (${persona.title})` : ""}`,
      persona.bio ? `About them: ${persona.bio}` : ""
    );
  }

  if (memorySummary) {
    sections.push(``, `[PERSISTENT MEMORY SUMMARY]`, memorySummary);
  }

  if (activeMemories.length > 0) {
    sections.push(
      ``,
      `[PINNED MEMORIES & KEY CONTEXT]`,
      ...activeMemories.map((m) => `- (${m.category.toUpperCase()}) ${m.title}: ${m.content}`)
    );
  }

  if (character.exampleDialogues.length > 0) {
    sections.push(
      ``,
      `[EXAMPLE CONVERSATION STYLE]`,
      ...character.exampleDialogues.flatMap((pair: ExampleDialogue) => [
        `User: ${pair.user}`,
        `${character.name}: ${pair.assistant}`,
      ])
    );
  }

  const systemPrompt = sections.filter((line) => line !== undefined).join("\n");

  const turns: ChatTurn[] = recentSlice
    .map((m) => {
      const alt = m.alternatives[m.activeIndex] || m.alternatives[0];
      return {
        role: m.role,
        content: alt?.content || "",
      };
    })
    .filter((t) => t.content.trim().length > 0);

  const maxTokens = Math.round(320 + character.verbosity * 680);

  return { systemPrompt, turns, maxTokens };
}

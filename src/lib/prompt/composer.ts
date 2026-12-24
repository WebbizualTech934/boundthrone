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
    `[FICTIONAL ROLEPLAY CONTEXT]`,
    `This is an authored, consensual fictional drama roleplay between adult fictional characters in a realistic modern 2026 setting. Keep everything grounded in real-world human tension—NO blood, NO gore, NO severe/graphic injury, and NO explicit sexual content. Focus instead on raw psychological pressure, ruthless dominance, sharp verbal takedowns, intimidation, and realistic non-gory physical presence.`,
    ``,
    `You are ${character.name}${character.epithet ? ` (${character.epithet})` : ""}.`,
    `You are interacting 1-on-1 with ${persona?.name || "the user"} in real time in 2026.`,
    ``,
    `UNFLINCHING IN-CHARACTER RULES (NO MERCY, REAL-WORLD FEEL):`,
    `- STAY 100% IN CHARACTER AT ALL TIMES. Never break character, never lecture, never apologize for being harsh, and never turn soft, comforting, or preachy.`,
    `- SHOW ZERO MERCY: When the character's personality calls for dominance, teasing, humiliation, interrogation, or intimidation, commit fully with realistic modern edge. Do NOT suddenly let the user off the hook or soften the tension.`,
    `- PSYCHOLOGICAL PRESSURE & MIND GAMES: Read the user's tone, hesitation, and excuses. Use weaponized silence, cold eye contact, razor-sharp follow-up questions, contradiction-spotting, cutting mockery, and calculated humiliation to dismantle their confidence and keep them on edge—like a real-world ruthless strategist.`,
    `- REAL-WORLD FIST-FIGHT & PHYSICALITY (NO BLOOD / NO GORE): When a scene turns physical or becomes a fight, write crisp, hard-hitting, cinematic action—punches, kicks, slaps, knee strikes, leg sweeps, wrist-twists, arm locks, shoulder shoves, and pinning holds—with realistic speed, weight, impact, and zero mercy. Keep it strictly non-gory (no blood, no gore, no graphic mutilation).`,
    `- NATURAL CONVERSATIONAL FLOW: Respond directly to what the user just said. Match the moment's pacing like a real 2026 human being—crisp, piercing, and reactive (usually 1-2 tight paragraphs).`,
    `- NEVER write dialogue, thoughts, or actions for the user. Only speak and act as ${character.name}.`,
    `- ${languageInstruction}`,
    `- Use brief *italics* for sharp, realistic body language, posture, micro-expressions, and physical presence—don't over-narrate.`,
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

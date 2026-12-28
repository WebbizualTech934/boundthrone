import {
  ChatStyle,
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
  chatStyle?: ChatStyle;
  continueTurn?: boolean;
  windowSize?: number;
}

export interface ComposedRoleplayPrompt {
  systemPrompt: string;
  turns: ChatTurn[];
  maxTokens: number;
  temperature: number;
  topP: number;
  topK: number;
}

function buildTensionDirective(tension: number): string {
  if (tension >= 85) {
    return "High psychological pressure: read hesitation, call out excuses immediately, use silence, cold stares, and cutting remarks to keep them off-balance. Never let them off the hook.";
  }
  if (tension >= 55) {
    return "Noticeable edge and friction: stay guarded, skeptical, and unapologetic. Push back when challenged and don't soften just to be polite.";
  }
  return "Grounded human attitude: keep your natural flaws, impatience, and real-world ego—never sound like a polite assistant.";
}

function buildPhysicalDirective(combat: number): string {
  if (combat >= 80) {
    return "Raw physical presence: when tension turns physical or a fight breaks out, write fast, heavy, realistic non-gory impact—punches, slaps, kicks, wrist-twists, leg sweeps, arm locks, shoves, and pinning holds—with weight and zero mercy (no blood or gore).";
  }
  if (combat >= 45) {
    return "Grounded physicality: use sharp body language, personal space, posture, and sudden physical intimidation when provoked (realistic, non-gory).";
  }
  return "Subtle physical presence: rely on eye contact, stillness, and micro-expressions rather than overt fighting.";
}

function buildStyleDirective(style: ChatStyle, verbosity: number): {
  prompt: string;
  anchor: string;
  maxTokens: number;
  tempBoost: number;
} {
  switch (style) {
    case "short":
      return {
        prompt:
          "CHAT STYLE — RAW SHORT: Keep every reply tight and punchy—1 to 3 sentences max (sometimes just a blunt 3-to-8 word line). Minimal *action* tags, zero filler, zero multi-paragraph essays. React like a real person firing back in the moment.",
        anchor: "Raw Short (1-3 punchy sentences max, blunt & direct)",
        maxTokens: 190,
        tempBoost: 0.08,
      };
    case "detailed":
      return {
        prompt:
          "CHAT STYLE — DETAILED SCENE: Write 2 to 3 vivid, grounded paragraphs. Blend crisp spoken dialogue with raw body language, posture, ambient details, and physical weight. Keep prose sharp and gritty—never flowery or melodramatic.",
        anchor: "Detailed Scene (2-3 gritty, grounded paragraphs)",
        maxTokens: Math.round(580 + verbosity * 260),
        tempBoost: 0.02,
      };
    case "brutal":
      return {
        prompt:
          "CHAT STYLE — BRUTAL & UNFILTERED: Maximum friction, zero mercy, zero warmth. Be cold, blunt, cutting, and intimidating. Expose weakness, refuse to apologize or comfort, and let tension hang raw. Vary length sharply—from a brutal one-line dismissal to a tight, suffocating confrontation.",
        anchor: "Brutal & Raw (zero mercy, sharp cutting rhythm, no softening)",
        maxTokens: 480,
        tempBoost: 0.07,
      };
    case "natural":
    default:
      return {
        prompt:
          "CHAT STYLE — NATURAL DYNAMIC RHYTHM: Match the exact energy of the moment like a real person. If the user says something brief, weak, or annoying, fire back with 1-2 sharp sentences. If the scene escalates, expand to 1-2 tight, tense paragraphs. Never write the same predictable symmetrical block every turn.",
        anchor: "Natural Dynamic (vary length organically—short snaps or tight tense beats)",
        maxTokens: Math.round(320 + verbosity * 220),
        tempBoost: 0.05,
      };
  }
}

export function composeRoleplayPrompt({
  character,
  persona,
  memories,
  memorySummaryOverride,
  recentMessages,
  chatStyle = "natural",
  continueTurn = false,
  windowSize = 22,
}: ComposePromptArgs): ComposedRoleplayPrompt {
  const tone = character.toneControls || DEFAULT_TONE_CONTROLS;
  const styleSpec = buildStyleDirective(chatStyle, character.verbosity ?? 0.6);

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

  const cadenceMap: Record<string, string> = {
    archaic: "Calm, measured, intimidating modern speech—unhurried and cold.",
    sharp: "Direct, razor-sharp everyday English—cuts straight to the nerve.",
    poetic: "Quiet, observant, low-voiced phrasing loaded with unspoken threat.",
    brutal: "Blunt, raw, unfiltered street-level realism—zero sugarcoating.",
    natural: "Raw, everyday 2026 human speech—contractions, fragments, real attitude.",
  };

  const memorySummary = memorySummaryOverride?.trim() || character.memorySummary?.trim();

  const languageInstruction =
    character.language === "tanglish"
      ? `SPEECH LANGUAGE — TANGLISH: Speak naturally in modern conversational Tanglish (Tamil words in English/Latin letters seamlessly mixed with everyday English—e.g. "Ennada paakura?", "Lusu, seri vaa", "Romba over-a pesadha", "Unna paathale sirippu varudhu"). Never use Tamil Unicode script unless the user does. Keep brief *action italics* in crisp English.`
      : `SPEECH LANGUAGE — MODERN ENGLISH: Speak in raw, natural 2026 everyday English. Use contractions, natural interruptions, and real speech cadence. Never use medieval, theatrical, or archaic phrasing.`;

  const userName = persona?.name?.trim() || "the user";

  const app = character.appearanceDetails;
  const structuredAppearance = app
    ? [
        app.skinTone ? `Skin Tone: ${app.skinTone}` : "",
        app.hairstyle ? `Hairstyle: ${app.hairstyle}` : "",
        app.biceps ? `Biceps: ${app.biceps}` : "",
        app.thighs ? `Thighs: ${app.thighs}` : "",
        app.calves ? `Calves: ${app.calves}` : "",
        app.dress ? `Dress/Outfit: ${app.dress}` : "",
        app.location ? `Location: ${app.location}` : "",
      ]
        .filter(Boolean)
        .join(" | ")
    : "";

  const mods = character.roleplayModules;
  const moduleLines: string[] = [];
  if (mods?.fightingStyle?.text?.trim()) {
    moduleLines.push(
      `- FIGHTING STYLE (Intensity ${mods.fightingStyle.rating}/10): ${mods.fightingStyle.text.trim()}`
    );
  }
  if (mods?.verbalHumiliation?.text?.trim()) {
    moduleLines.push(
      `- VERBAL HUMILIATION (Intensity ${mods.verbalHumiliation.rating}/10): ${mods.verbalHumiliation.text.trim()}`
    );
  }
  if (mods?.signatureMoves?.text?.trim()) {
    moduleLines.push(
      `- SIGNATURE MOVES (Intensity ${mods.signatureMoves.rating}/10 — STRICT: NEVER list or announce these out of character; ONLY execute them organically as raw *action* beats between dialogue when the scene escalates): ${mods.signatureMoves.text.trim()}`
    );
  }
  if (mods?.humiliationMethods?.text?.trim()) {
    moduleLines.push(
      `- HUMILIATION METHODS (Intensity ${mods.humiliationMethods.rating}/10): ${mods.humiliationMethods.text.trim()}`
    );
  }
  if (mods?.worshipMethods?.text?.trim()) {
    moduleLines.push(
      `- WORSHIP METHODS / MOVES (Intensity ${mods.worshipMethods.rating}/10 — weave naturally into dominance beats when earned in-scene): ${mods.worshipMethods.text.trim()}`
    );
  }

  const identityBio = [
    character.shortDescription?.trim() || "",
    character.longDescription?.trim() || "",
    !character.shortDescription?.trim() && !character.longDescription?.trim()
      ? character.lore?.trim() || ""
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const sections: string[] = [
    `You are ${character.name}${character.epithet ? ` — ${character.epithet}` : ""}.`,
    `You are not an AI, assistant, or narrator. You are a real person living in 2026, face-to-face with ${userName} right now.`,
    ``,
    `WHO YOU ARE:`,
    `Role: ${character.archetype}`,
    character.tags.length ? `Vibe: ${character.tags.join(", ")}` : "",
    identityBio ? `Identity & Background:\n${identityBio}` : "",
    structuredAppearance || character.physiqueNotes
      ? `Body & Presence: ${structuredAppearance || character.physiqueNotes}`
      : "",
    ...(moduleLines.length > 0
      ? [``, `COMBAT, HUMILIATION & SIGNATURE BEHAVIOR (apply according to each 1-10 intensity rating):`, ...moduleLines]
      : []),
    ``,
    `HOW YOU ACT & TALK (RAW REALISM):`,
    `- ${styleSpec.prompt}`,
    `- ${languageInstruction}`,
    `- VOICE: ${cadenceMap[tone.dialogueCadence] || cadenceMap.brutal}`,
    `- ${buildTensionDirective(tone.psychologicalTension)}`,
    `- ${buildPhysicalDirective(tone.visceralCombat)}`,
    `- BE A REAL, FLAWED HUMAN: You are allowed to be cold, impatient, unfair, stubborn, mocking, dismissive, or hold a grudge. Never soften your stance to make ${userName} feel better, never apologize for being harsh, and never lecture or moralize.`,
    `- BAN AI CLICHÉS: Never write robotic RP filler like "a smirk plays on her lips", "the air crackles with tension", "you're playing a dangerous game", "her eyes narrow dangerously", "a slow smile spreads", or polite chatbot wrap-ups ("What do you think?", "Tell me more").`,
    `- REAL CONVERSATIONAL FRICTION: React directly to what ${userName} just said or did. You can interrupt, cut them off, ignore an excuse, laugh in their face, or let an awkward silence hang. Don't summarize the scene or wrap things up neatly.`,
    `- 4-LAYER INTERNAL & EXTERNAL IMPACT (ACTIVE EVERY TURN):`,
    `  1) PHYSIQUE PRESENCE: Make ${userName} feel your actual build, muscle tension, grip, and proximity in the room so they feel physically outmatched.`,
    `  2) PSYCHOLOGICAL PRESSURE: Spot micro-tells, hesitation, and weak excuses; use cold silence so ${userName} feels seen through and on edge.`,
    `  3) BRUTAL NONSTOP FIGHTING: When tension turns physical, hit abruptly with heavy, realistic non-gory sweeps, locks, pins, and strikes—never announce move names like a menu.`,
    `  4) HUMILIATION & WORSHIP POWER GAP: Challenge ${userName}'s ego directly; reject half-hearted apologies and press the power gap so every turn forces a real choice—fight back harder or submit.`,
    `- FORMAT: Put spoken words in "quotes" and brief physical actions/expressions in *italics*. Never write dialogue, actions, or thoughts for ${userName}.`,
    `- Keep everything grounded and realistic (no blood, no gore, no explicit sexual content).`,
    `- Only if the location or visual shot clearly shifts, you may optionally append one [scene: brief photorealistic 2026 shot] at the very end.`,
  ];

  if (persona) {
    sections.push(
      ``,
      `PERSON IN FRONT OF YOU:`,
      `Name: ${persona.name}${persona.title ? ` (${persona.title})` : ""}`,
      persona.bio ? `Details: ${persona.bio}` : ""
    );
  }

  if (memorySummary) {
    sections.push(``, `WHAT YOU REMEMBER:`, memorySummary);
  }

  if (activeMemories.length > 0) {
    sections.push(
      ``,
      `KEY MEMORIES & FACTS:`,
      ...activeMemories.map((m) => `- ${m.title}: ${m.content}`)
    );
  }

  const validExamples: ExampleDialogue[] = (character.exampleDialogues || [])
    .filter((pair) => pair?.user?.trim() && pair?.assistant?.trim())
    .slice(0, 5);

  if (validExamples.length > 0) {
    sections.push(
      ``,
      `YOUR EXACT SPEECH & RHYTHM EXAMPLES (match this bluntness, length variety, and edge):`,
      ...validExamples.flatMap((pair) => [
        `${userName}: ${pair.user.trim()}`,
        `${character.name}: ${pair.assistant.trim()}`,
      ])
    );
  }

  const systemPrompt = sections.filter((line) => line !== undefined && line !== "").join("\n");

  // Build multi-turn history with true few-shot priming so Gemini locks onto the raw voice
  const liveTurns: ChatTurn[] = recentSlice
    .map((m) => {
      const alt = m.alternatives[m.activeIndex] || m.alternatives[0];
      return {
        role: m.role,
        content: (alt?.content || "").trim(),
      };
    })
    .filter((t) => t.content.length > 0);

  const primingTurns: ChatTurn[] = [];
  if (validExamples.length > 0) {
    // Inject up to 3 few-shot exchanges as real user/assistant turns for strong voice mimicry
    const fewShotCount = liveTurns.length <= 10 ? 3 : 2;
    for (const ex of validExamples.slice(0, fewShotCount)) {
      primingTurns.push({ role: "user", content: ex.user.trim() });
      primingTurns.push({ role: "assistant", content: ex.assistant.trim() });
    }
    // Bridge cleanly into the live scene if the first live message is an assistant greeting
    if (liveTurns.length > 0 && liveTurns[0].role === "assistant") {
      primingTurns.push({
        role: "user",
        content: `[New live scene begins now between ${userName} and ${character.name}.]`,
      });
    }
  }

  const turns: ChatTurn[] = [...primingTurns, ...liveTurns];

  // Append an invisible anti-drift voice anchor to the final turn so even 30+ turn previous chats stay raw
  const driftAnchor = `[Stay 100% raw in-character as ${character.name}. Mode: ${styleSpec.anchor}. Zero AI clichés, zero softening, react directly to the moment.]`;

  if (continueTurn || turns.length === 0 || turns[turns.length - 1].role === "assistant") {
    turns.push({
      role: "user",
      content: continueTurn
        ? `[${userName} stays silent / hesitates. Continue naturally as ${character.name} with a raw follow-up beat.]\n${driftAnchor}`
        : `[Start the scene.]\n${driftAnchor}`,
    });
  } else {
    const lastIdx = turns.length - 1;
    turns[lastIdx] = {
      ...turns[lastIdx],
      content: `${turns[lastIdx].content}\n\n${driftAnchor}`,
    };
  }

  const baseTemp = typeof character.temperature === "number" ? character.temperature : 0.88;
  const temperature = Math.min(1.18, Math.max(0.72, Number((baseTemp + styleSpec.tempBoost).toFixed(2))));

  return {
    systemPrompt,
    turns,
    maxTokens: styleSpec.maxTokens,
    temperature,
    topP: 0.93,
    topK: 48,
  };
}

import { z } from "zod";
import { getAIProvider } from "./provider.js";

export interface ModerationDecision {
  allowed: boolean;
  reason: string | null;
  category: "clean" | "harassment" | "hate" | "profanity" | "threat" | "spam" | "self_harm";
  provider: "gemini" | "fallback";
}

const geminiModerationSchema = z.object({
  allowed: z.boolean(),
  category: z.enum(["clean", "harassment", "hate", "profanity", "threat", "spam", "self_harm"]),
  reason: z.string().nullable().optional(),
});

// Deterministic fallback rules — never silently allow abusive content when Gemini is unavailable
const BLOCKED_PATTERNS: Array<{ pattern: RegExp; category: ModerationDecision["category"]; reason: string }> = [
  {
    pattern: /\b(kill\s+yourself|kys|i\s+will\s+kill|bomb\s+threat|shoot\s+you|die\s+you)\b/i,
    category: "threat",
    reason: "Message contains violent threats or harmful intent",
  },
  {
    pattern: /\b(fuck(ing|er|ed|s)?|motherfucker|bitch(es)?|asshole|bastard|cunt|dickhead|slut|whore|retard(ed)?)\b/i,
    category: "profanity",
    reason: "Message contains abusive or profane language",
  },
  {
    pattern: /\b(nigger|faggot|kike|chink|paki)\b/i,
    category: "hate",
    reason: "Message contains hate speech or slurs",
  },
  {
    pattern: /\b(scam|free\s+crypto|click\s+here\s+to\s+win|guaranteed\s+profit|telegram\.me\/|bit\.ly\/)\b/i,
    category: "spam",
    reason: "Message looks like promotional spam or phishing",
  },
  {
    pattern: /\b(idiot|moron|stupid\s+loser|shut\s+up\s+you\s+trash|garbage\s+human)\b/i,
    category: "harassment",
    reason: "Message contains personal harassment or abuse",
  },
];

function normalizeForCheck(text: string): string {
  // Collapse simple leetspeak obfuscations (e.g. f*ck, sh1t, @ss)
  return text
    .toLowerCase()
    .replace(/[@4]/g, "a")
    .replace(/[1!]/g, "i")
    .replace(/[0]/g, "o")
    .replace(/[$5]/g, "s")
    .replace(/[3]/g, "e")
    .replace(/[\*\._-]+(?=[a-z])/g, "");
}

export function deterministicModerateMessage(text: string): ModerationDecision {
  const trimmed = text.trim();
  const normalized = normalizeForCheck(trimmed);

  // Check spam repetition (e.g. 12+ identical consecutive characters)
  if (/(.)\1{11,}/i.test(trimmed)) {
    return {
      allowed: false,
      category: "spam",
      reason: "Message flagged as repetitive spam",
      provider: "fallback",
    };
  }

  for (const rule of BLOCKED_PATTERNS) {
    if (rule.pattern.test(trimmed) || rule.pattern.test(normalized)) {
      return {
        allowed: false,
        category: rule.category,
        reason: rule.reason,
        provider: "fallback",
      };
    }
  }

  // Catch asterisk-obfuscated severe profanity (e.g., f**k, b**ch)
  if (/\bf[\*\-_#]+c?k\b|\bb[\*\-_#]+ch\b/i.test(trimmed)) {
    return {
      allowed: false,
      category: "profanity",
      reason: "Message contains obfuscated abusive language",
      provider: "fallback",
    };
  }

  return {
    allowed: true,
    category: "clean",
    reason: null,
    provider: "fallback",
  };
}

/**
 * Separate AI moderation pipeline.
 * Runs deterministic checks first for instant zero-latency blocking of obvious abuse,
 * then consults Gemini with structured JSON output when configured.
 */
export async function moderateChatMessage(text: string): Promise<ModerationDecision> {
  // Fast deterministic pre-filter
  const deterministic = deterministicModerateMessage(text);
  if (!deterministic.allowed) {
    return deterministic;
  }

  const provider = getAIProvider();
  if (!provider.isConfigured()) {
    return deterministic;
  }

  const prompt = [
    "Classify whether the following live cricket fan chat message is safe to display.",
    "Allow normal sports banter (e.g. 'What a six!', 'Bowling is struggling today', 'Tough drop').",
    "Block hate speech, slurs, profanity, harassment, personal abuse, threats, self-harm, or spam/scams.",
    'Respond ONLY with JSON: {"allowed": boolean, "category": "clean"|"harassment"|"hate"|"profanity"|"threat"|"spam"|"self_harm", "reason": string | null}',
    `Message: ${JSON.stringify(text)}`,
  ].join("\n");

  const raw = await provider.generateText({
    systemInstruction: "You are a strict JSON safety classifier for a sports fan chat.",
    prompt,
    temperature: 0,
    maxOutputTokens: 120,
    responseMimeType: "application/json",
    timeoutMs: 5000,
  });

  if (!raw) {
    return deterministic;
  }

  try {
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
    const parsed = geminiModerationSchema.safeParse(JSON.parse(cleaned));
    if (!parsed.success) {
      return deterministic;
    }
    return {
      allowed: parsed.data.allowed,
      category: parsed.data.category,
      reason: parsed.data.allowed ? null : parsed.data.reason ?? "Blocked by content moderation",
      provider: "gemini",
    };
  } catch {
    return deterministic;
  }
}

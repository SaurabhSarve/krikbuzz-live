import { GoogleGenAI } from "@google/genai";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

export interface GenerateTextOptions {
  systemInstruction?: string;
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  responseMimeType?: "text/plain" | "application/json";
  timeoutMs?: number;
}

export interface AIProviderResult {
  text: string;
  provider: "gemini" | "fallback";
  model?: string;
}

export interface AIProvider {
  readonly name: string;
  isConfigured(): boolean;
  generateText(options: GenerateTextOptions): Promise<string | null>;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`AI request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    timer.unref();
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function classifyProviderError(err: unknown): {
  statusCode: number | null;
  errorCategory: string;
  retryable: boolean;
} {
  const anyErr = err as { status?: number; code?: number; message?: string } | null;
  const msg = String(anyErr?.message ?? err ?? "");

  let statusCode: number | null =
    typeof anyErr?.status === "number"
      ? anyErr.status
      : typeof anyErr?.code === "number"
      ? anyErr.code
      : null;

  if (!statusCode) {
    const match = msg.match(/\b(400|401|403|404|429|500|502|503|504)\b/);
    if (match) statusCode = Number(match[1]);
  }

  if (/timed out/i.test(msg)) {
    return { statusCode: null, errorCategory: "TIMEOUT", retryable: true };
  }
  if (statusCode === 429 || /RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(msg)) {
    return { statusCode: statusCode ?? 429, errorCategory: "QUOTA_OR_RATE_LIMIT", retryable: false };
  }
  if (statusCode === 401 || statusCode === 403 || /PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) {
    return { statusCode: statusCode ?? 403, errorCategory: "AUTH_OR_PERMISSION", retryable: false };
  }
  if (statusCode === 404 || /NOT_FOUND/i.test(msg)) {
    return { statusCode: 404, errorCategory: "MODEL_NOT_FOUND", retryable: false };
  }
  if (statusCode === 400 || /INVALID_ARGUMENT/i.test(msg)) {
    return { statusCode: 400, errorCategory: "INVALID_REQUEST", retryable: false };
  }
  if (statusCode && statusCode >= 500) {
    return { statusCode, errorCategory: "PROVIDER_SERVER_ERROR", retryable: true };
  }
  return { statusCode, errorCategory: "UNKNOWN_ERROR", retryable: false };
}

/**
 * Google Gemini provider using the official @google/genai SDK with:
 * - timeout enforcement & safe failure isolation
 * - structured non-secret error logging (status code, category, duration)
 * - fail-fast behavior on 429 quota / 400 / 403 / 404 errors (no retry storms)
 * - temporary 60s circuit-breaker cooldown after HTTP 429 responses
 */
export class GeminiProvider implements AIProvider {
  public readonly name = "gemini";
  private client: GoogleGenAI | null = null;
  private lastCallTimestamp = 0;
  private minGapMs = 1500;
  private quotaCooldownUntil = 0;
  private readonly quotaCooldownMs = 60_000;

  constructor(private readonly apiKey: string, private readonly model: string) {
    if (this.apiKey) {
      this.client = new GoogleGenAI({ apiKey: this.apiKey });
    }
  }

  public isConfigured(): boolean {
    return Boolean(this.client && this.apiKey);
  }

  public async generateText(options: GenerateTextOptions): Promise<string | null> {
    if (!this.client) return null;

    const now = Date.now();
    if (now < this.quotaCooldownUntil) {
      logger.debug("Gemini skipped during 429 quota cooldown", {
        provider: this.name,
        model: this.model,
        cooldownRemainingMs: this.quotaCooldownUntil - now,
        fallbackUsed: true,
      });
      return null;
    }

    // Spacing throttle to avoid bursting free-tier RPM limits
    const waitMs = this.minGapMs - (now - this.lastCallTimestamp);
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
    }
    this.lastCallTimestamp = Date.now();

    const timeoutMs = options.timeoutMs ?? env.GEMINI_TIMEOUT_MS;
    const maxRetries = Math.min(env.GEMINI_MAX_RETRIES, 1);

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const attemptStart = Date.now();
      try {
        const response = await withTimeout(
          this.client.models.generateContent({
            model: this.model,
            contents: options.prompt,
            config: {
              systemInstruction: options.systemInstruction,
              temperature: options.temperature ?? 0.3,
              maxOutputTokens: options.maxOutputTokens ?? 256,
              responseMimeType: options.responseMimeType ?? "text/plain",
            },
          }),
          timeoutMs
        );

        const text = response.text?.trim();
        if (text) {
          logger.debug("Gemini generation succeeded", {
            provider: this.name,
            model: this.model,
            durationMs: Date.now() - attemptStart,
            attempt: attempt + 1,
            fallbackUsed: false,
          });
          return text;
        }
        return null;
      } catch (err) {
        const classified = classifyProviderError(err);
        if (classified.errorCategory === "QUOTA_OR_RATE_LIMIT") {
          this.quotaCooldownUntil = Date.now() + this.quotaCooldownMs;
        }
        const canRetry = classified.retryable && attempt < maxRetries;
        logger.warn("Gemini generation failed", {
          provider: this.name,
          model: this.model,
          statusCode: classified.statusCode,
          errorCategory: classified.errorCategory,
          durationMs: Date.now() - attemptStart,
          attempt: attempt + 1,
          maxAttempts: maxRetries + 1,
          retrying: canRetry,
          fallbackUsed: !canRetry,
        });
        if (!canRetry) return null;
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
      }
    }

    return null;
  }
}

let activeProvider: AIProvider = new GeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL);

export function getAIProvider(): AIProvider {
  return activeProvider;
}

export function setAIProvider(provider: AIProvider): void {
  activeProvider = provider;
}

export function getActiveModelName(): string {
  return env.GEMINI_MODEL;
}

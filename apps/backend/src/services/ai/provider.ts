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

/**
 * Google Gemini provider using the official @google/genai SDK with
 * timeout enforcement, bounded retries, and safe failure isolation.
 */
export class GeminiProvider implements AIProvider {
  public readonly name = "gemini";
  private client: GoogleGenAI | null = null;
  private lastCallTimestamp = 0;
  private minGapMs = 150;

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

    // Simple spacing throttle to prevent bursting free/low-tier quotas
    const now = Date.now();
    const waitMs = this.minGapMs - (now - this.lastCallTimestamp);
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
    }
    this.lastCallTimestamp = Date.now();

    const timeoutMs = options.timeoutMs ?? env.GEMINI_TIMEOUT_MS;
    const maxRetries = env.GEMINI_MAX_RETRIES;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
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
        if (text) return text;
        return null;
      } catch (err) {
        const isLast = attempt === maxRetries;
        logger.warn("Gemini generation attempt failed", {
          attempt: attempt + 1,
          maxRetries: maxRetries + 1,
          model: this.model,
          error: err instanceof Error ? err.message : String(err),
        });
        if (isLast) return null;
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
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

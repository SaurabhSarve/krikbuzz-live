import dotenv from "dotenv";
import { z } from "zod";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default("0.0.0.0"),
  DATABASE_URL: z
    .string()
    .min(1)
    .default("postgresql://krikbuzz:krikbuzz_dev_password@localhost:5432/krikbuzz_live?schema=public"),
  REDIS_URL: z.string().optional().default(""),
  JWT_SECRET: z
    .string()
    .min(16, "JWT_SECRET must be at least 16 characters")
    .default("dev-only-krikbuzz-secret-change-in-production"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  CORS_ORIGINS: z
    .string()
    .default("http://localhost:5173,http://127.0.0.1:5173"),
  SIMULATOR_ENABLED: z
    .string()
    .default("true")
    .transform((v) => v.toLowerCase() !== "false" && v !== "0"),
  SIMULATOR_INTERVAL_MS: z.coerce.number().int().min(500).max(60000).default(2800),
  SIMULATOR_LEASE_MS: z.coerce.number().int().min(5000).max(120000).default(15000),
  SIMULATOR_RESTART_DELAY_MS: z.coerce.number().int().min(2000).max(120000).default(12000),
  ADMIN_EMAIL: z.string().optional().default(""),
  ADMIN_PASSWORD: z.string().optional().default(""),
  ADMIN_NAME: z.string().optional().default("Match Admin"),
  DEMO_FAN_EMAIL: z.string().email().default("fan@krikbuzz.live"),
  DEMO_FAN_PASSWORD: z.string().min(6).default("KrikbuzzFan!2026"),
  DEMO_FAN_NAME: z.string().min(1).default("Demo Fan"),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().default("gemini-3.5-flash-lite"),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
  GEMINI_MAX_RETRIES: z.coerce.number().int().min(0).max(5).default(2),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type AppEnv = z.infer<typeof envSchema>;

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  throw new Error("Environment validation failed");
}

export const env: AppEnv = parsed.data;

if (
  env.NODE_ENV === "production" &&
  (env.JWT_SECRET.startsWith("dev-only-") || env.JWT_SECRET.length < 32)
) {
  throw new Error("JWT_SECRET must be at least 32 characters and non-default in production");
}

export const corsOriginsList = env.CORS_ORIGINS.split(",")
  .map((s) => s.trim())
  .filter(Boolean);

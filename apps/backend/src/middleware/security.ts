import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { corsOriginsList, env } from "../config/env.js";

export const securityHeaders = helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: false, // API server; CSP configured at frontend host
});

export const corsMiddleware = cors({
  origin(origin, callback) {
    // Allow non-browser clients (curl, server-to-server, automated tests)
    if (!origin) return callback(null, true);
    if (corsOriginsList.includes(origin)) {
      return callback(null, true);
    }
    if (env.NODE_ENV !== "production" && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }
    // Reject cleanly without leaking a 500 stack trace
    return callback(null, false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
});

export const generalApiLimiter = rateLimit({
  windowMs: 60_000,
  max: env.NODE_ENV === "test" ? 10000 : 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please slow down" },
  skip: (req) => req.path === "/health" || req.path === "/api/health",
});

export const authLimiter = rateLimit({
  windowMs: 60_000,
  max: env.NODE_ENV === "test" ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many authentication attempts, please wait a minute" },
});

// Protects Gemini AI endpoints against token abuse / automated scraping
export const aiLimiter = rateLimit({
  windowMs: 60_000,
  max: env.NODE_ENV === "test" ? 1000 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many AI requests. Please wait a minute before asking again." },
});

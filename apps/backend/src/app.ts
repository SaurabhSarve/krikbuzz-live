import express from "express";
import { corsMiddleware, generalApiLimiter, securityHeaders } from "./middleware/security.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { healthRouter } from "./routes/health.js";
import { authRouter } from "./routes/auth.js";
import { matchesRouter } from "./routes/matches.js";
import { adminRouter } from "./routes/admin.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(securityHeaders);
  app.use(corsMiddleware);
  app.use(express.json({ limit: "256kb" }));
  app.use(generalApiLimiter);

  // Official API routes
  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/matches", matchesRouter);
  app.use("/api/matches", adminRouter);

  // Root banner
  app.get("/", (_req, res) => {
    res.json({
      name: "Krikbuzz Live API",
      tagline: "Your Cricket. Your Moment. Live.",
      health: "/api/health",
      websocket: "/ws?matchId=demo&since=0",
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

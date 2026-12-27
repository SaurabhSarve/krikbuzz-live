import { Router } from "express";
import { authLimiter } from "../middleware/security.js";
import { requireAuth } from "../middleware/auth.js";
import { getUserProfile, loginUser, signupUser } from "../services/authService.js";

export const authRouter = Router();

authRouter.post("/signup", authLimiter, async (req, res, next) => {
  try {
    const result = await signupUser(req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/login", authLimiter, async (req, res, next) => {
  try {
    const result = await loginUser(req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post("/logout", (_req, res) => {
  // Stateless JWT logout; client clears token
  res.json({ ok: true });
});

authRouter.get("/me", requireAuth, async (req, res, next) => {
  try {
    const profile = await getUserProfile(req.user!.userId);
    res.json(profile);
  } catch (err) {
    next(err);
  }
});

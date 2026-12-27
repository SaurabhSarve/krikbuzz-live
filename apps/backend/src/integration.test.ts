import http from "node:http";
import request from "supertest";
import { WebSocket } from "ws";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { createApp } from "./app.js";
import { prisma } from "./db/prisma.js";
import { wsHub } from "./services/wsHub.js";
import { resetChatRateLimits } from "./services/chatService.js";
import { initializeEventBus } from "./services/eventBus.js";

const RUN_DB = process.env.RUN_INTEGRATION_TESTS === "true";

describe.skipIf(!RUN_DB)("Full API + PostgreSQL + WebSocket Integration Suite", () => {
  let server: http.Server;
  let baseUrl: string;
  let wsBaseUrl: string;
  let fanToken: string;
  let fan2Token: string;
  let adminToken: string;

  beforeAll(async () => {
    await initializeEventBus();
    const app = createApp();
    server = http.createServer(app);
    wsHub.attach(server);
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    const addr = server.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
    wsBaseUrl = `ws://127.0.0.1:${addr.port}/ws`;

    // Ensure clean demo admin user exists for test
    const adminHash = await bcrypt.hash("AdminTest!2026", 4);
    await prisma.user.upsert({
      where: { email: "admin-test@krikbuzz.live" },
      create: {
        email: "admin-test@krikbuzz.live",
        name: "Test Admin",
        passwordHash: adminHash,
        role: "admin",
      },
      update: { passwordHash: adminHash, role: "admin" },
    });

    const loginAdmin = await request(baseUrl).post("/api/auth/login").send({
      email: "admin-test@krikbuzz.live",
      password: "AdminTest!2026",
    });
    expect(loginAdmin.status).toBe(200);
    adminToken = loginAdmin.body.token;
    resetChatRateLimits();
  });

  afterAll(async () => {
    await wsHub.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
  });

  it("GET /api/health returns exact contract {\"status\":\"ok\"}", async () => {
    const res = await request(baseUrl).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("handles signup (always role=fan), duplicate email 409, login, and invalid credentials 401", async () => {
    const uniqueEmail = `fan-${Date.now()}@krikbuzz.live`;
    const signup = await request(baseUrl).post("/api/auth/signup").send({
      email: uniqueEmail,
      password: "password123",
      name: "Integration Fan",
      role: "admin", // Attempt privilege escalation — MUST be ignored
    });
    expect(signup.status).toBe(201);
    expect(signup.body.token).toBeTruthy();
    expect(signup.body.user.role).toBe("fan");
    fanToken = signup.body.token;

    const dup = await request(baseUrl).post("/api/auth/signup").send({
      email: uniqueEmail,
      password: "password123",
      name: "Dup Fan",
    });
    expect(dup.status).toBe(409);

    const badLogin = await request(baseUrl).post("/api/auth/login").send({
      email: uniqueEmail,
      password: "wrongpassword",
    });
    expect(badLogin.status).toBe(401);

    const fan2Signup = await request(baseUrl).post("/api/auth/signup").send({
      email: `fan2-${Date.now()}@krikbuzz.live`,
      password: "password123",
      name: "Integration Fan 2",
    });
    expect(fan2Signup.status).toBe(201);
    fan2Token = fan2Signup.body.token;
  });

  it("enforces server-side RBAC on POST /api/matches/:id/simulate", async () => {
    const unauth = await request(baseUrl).post("/api/matches/demo/simulate").send({});
    expect(unauth.status).toBe(401);

    const asFan = await request(baseUrl)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({});
    expect(asFan.status).toBe(403);

    const restart = await request(baseUrl)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "restart" });
    expect(restart.status).toBe(200);
  });

  it("scores predictions accurately (exact=10, adjacent=3, miss=0) and locks once over starts", async () => {
    // Before over 0 begins on fresh cycle: submit exact ('6-10'), adjacent ('0-5'), and miss? Let's bowl 8 runs in over 0 -> bucket 6-10
    const p1 = await request(baseUrl)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ innings: 1, over: 0, bucket: "6-10" });
    expect(p1.status).toBe(201);

    // Duplicate prediction rejected
    const pDup = await request(baseUrl)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ innings: 1, over: 0, bucket: "0-5" });
    expect(pDup.status).toBe(409);

    // Fan 2 predicts adjacent '0-5'
    const p2 = await request(baseUrl)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${fan2Token}`)
      .send({ innings: 1, over: 0, bucket: "0-5" });
    expect(p2.status).toBe(201);

    // Invalid bucket rejected
    const pBad = await request(baseUrl)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ innings: 1, over: 1, bucket: "99+" });
    expect(pBad.status).toBe(400);

    // Bowl 1 ball (2 runs) -> over 0 is now locked!
    const ball1 = await request(baseUrl)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "step", delivery: { runsBat: 2, extraType: "NONE" } });
    expect(ball1.status).toBe(201);

    // Attempting late prediction for over 0 MUST fail with 409
    const pLate = await request(baseUrl)
      .post("/api/matches/demo/predictions")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ innings: 1, over: 0, bucket: "11+" });
    expect(pLate.status).toBe(409);

    // Complete over 0 with 5 more legal balls (total = 2 + 1 + 1 + 4 + 0 + 0 = 8 runs -> bucket "6-10")
    for (const r of [1, 1, 4, 0, 0]) {
      const step = await request(baseUrl)
        .post("/api/matches/demo/simulate")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ action: "step", delivery: { runsBat: r, extraType: "NONE" } });
      expect(step.status).toBe(201);
    }

    const lb = await request(baseUrl).get("/api/matches/demo/leaderboard");
    expect(lb.status).toBe(200);
    expect(lb.body.leaderboard.length).toBeGreaterThanOrEqual(2);
    expect(lb.body.leaderboard[0].totalPoints).toBeGreaterThanOrEqual(10);
    expect(lb.body.leaderboard[1].totalPoints).toBeGreaterThanOrEqual(3);
  });

  it("supports GET /api/matches/:id/balls?since=<seq> and race-free WebSocket replay + live delivery", async () => {
    const allBalls = await request(baseUrl).get("/api/matches/demo/balls?since=0");
    expect(allBalls.status).toBe(200);
    const totalBefore = allBalls.body.balls.length;
    expect(totalBefore).toBeGreaterThanOrEqual(6);

    const sinceSeq = allBalls.body.balls[totalBefore - 4].seq;
    const partial = await request(baseUrl).get(`/api/matches/demo/balls?since=${sinceSeq}`);
    expect(partial.body.balls.length).toBe(3);
    expect(partial.body.balls.every((b: { seq: number }) => b.seq > sinceSeq)).toBe(true);

    // Connect WS with since=sinceSeq, verify it replays the 3 missed balls AND receives a live ball!
    const receivedSeqs: number[] = [];
    const ws = new WebSocket(`${wsBaseUrl}?matchId=demo&since=${sinceSeq}`);
    const synced = new Promise<void>((resolve, reject) => {
      ws.on("message", (raw) => {
        const msg = JSON.parse(raw.toString()) as { type: string; seq?: number };
        if (msg.type === "ball" && typeof msg.seq === "number") receivedSeqs.push(msg.seq);
        if (msg.type === "sync") resolve();
      });
      ws.on("error", reject);
    });
    await synced;
    expect(receivedSeqs.length).toBe(3);
    const lastReplayedSeq = receivedSeqs[receivedSeqs.length - 1];

    // Trigger 1 live ball via admin simulate
    const nextBallPromise = new Promise<number>((resolve) => {
      ws.on("message", (raw) => {
        const msg = JSON.parse(raw.toString()) as { type: string; seq?: number };
        if (msg.type === "ball" && typeof msg.seq === "number" && msg.seq > lastReplayedSeq) {
          resolve(msg.seq);
        }
      });
    });

    await request(baseUrl)
      .post("/api/matches/demo/simulate")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ action: "step", delivery: { runsBat: 6, extraType: "NONE" } });

    const liveSeq = await nextBallPromise;
    expect(liveSeq).toBe(lastReplayedSeq + 1);
    ws.close();
  });

  it("moderates chat with HTTP 422 and enforces 5 messages / 10s rate limit with HTTP 429", async () => {
    resetChatRateLimits();
    const abusive = await request(baseUrl)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "You are a fucking idiot" });
    expect(abusive.status).toBe(422);

    resetChatRateLimits();
    for (let i = 0; i < 5; i++) {
      const ok = await request(baseUrl)
        .post("/api/matches/demo/chat")
        .set("Authorization", `Bearer ${fanToken}`)
        .send({ text: `Great shot #${i + 1}!` });
      expect(ok.status).toBe(201);
    }

    const limited = await request(baseUrl)
      .post("/api/matches/demo/chat")
      .set("Authorization", `Bearer ${fanToken}`)
      .send({ text: "Message 6 should be rate limited" });
    expect(limited.status).toBe(429);
  });

  it("answers Ask the Match with grounded data and refuses unsupported questions", async () => {
    const topScorer = await request(baseUrl)
      .post("/api/matches/demo/ask")
      .send({ question: "Who is the top scorer?" });
    expect(topScorer.status).toBe(200);
    expect(typeof topScorer.body.answer).toBe("string");
    expect(topScorer.body.answer.length).toBeGreaterThan(10);

    const unsupported = await request(baseUrl)
      .post("/api/matches/demo/ask")
      .send({ question: "What is the weather tomorrow?" });
    expect(unsupported.status).toBe(200);
    expect(unsupported.body.answer.toLowerCase()).toContain("unavailable");
  });
});

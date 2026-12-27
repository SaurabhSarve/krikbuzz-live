import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { prisma } from "../db/prisma.js";
import { logger } from "../utils/logger.js";
import { recordDelivery, restartDemoCycle } from "./matchService.js";

const DEMO_MATCH_ID = "demo";

/**
 * Backend Always-Live Demo Match Simulator.
 * - Independent of browser sessions.
 * - Uses PostgreSQL lease locking so multiple server instances NEVER emit duplicate balls.
 * - Resilient to temporary DB glitches and AI provider outages.
 * - Automatically starts a new demo match cycle after completion.
 */
export class DemoSimulatorService {
  private readonly instanceId = `sim-${process.pid}-${randomUUID().slice(0, 8)}`;
  private timer: NodeJS.Timeout | null = null;
  private isTicking = false;
  private isRunning = false;
  private pendingRestartAt: number | null = null;

  public start(): void {
    if (!env.SIMULATOR_ENABLED || this.isRunning) return;
    this.isRunning = true;

    logger.info("Starting always-live demo simulator", {
      instanceId: this.instanceId,
      matchId: DEMO_MATCH_ID,
      intervalMs: env.SIMULATOR_INTERVAL_MS,
    });

    // Kick off first tick shortly after startup
    this.timer = setInterval(() => {
      void this.tick();
    }, env.SIMULATOR_INTERVAL_MS);
    this.timer.unref();
  }

  public stop(): void {
    this.isRunning = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    void this.releaseLease();
    logger.info("Demo simulator stopped", { instanceId: this.instanceId });
  }

  public getStatus() {
    return {
      running: this.isRunning,
      enabled: env.SIMULATOR_ENABLED,
      instanceId: this.instanceId,
      matchId: DEMO_MATCH_ID,
      intervalMs: env.SIMULATOR_INTERVAL_MS,
    };
  }

  /**
   * Acquire or renew a short-lived PostgreSQL lease atomically.
   * Only the single instance holding the lease may advance the demo match.
   */
  private async acquireLease(): Promise<boolean> {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + env.SIMULATOR_LEASE_MS);

    try {
      const updated = await prisma.match.updateMany({
        where: {
          id: DEMO_MATCH_ID,
          OR: [
            { simLeaseOwner: null },
            { simLeaseOwner: this.instanceId },
            { simLeaseExpiresAt: null },
            { simLeaseExpiresAt: { lt: now } },
          ],
        },
        data: {
          simLeaseOwner: this.instanceId,
          simLeaseExpiresAt: expiresAt,
        },
      });
      return updated.count === 1;
    } catch (err) {
      logger.warn("Simulator lease acquisition error", {
        error: err instanceof Error ? err.message : String(err),
      });
      return false;
    }
  }

  private async releaseLease(): Promise<void> {
    try {
      await prisma.match.updateMany({
        where: { id: DEMO_MATCH_ID, simLeaseOwner: this.instanceId },
        data: { simLeaseOwner: null, simLeaseExpiresAt: null },
      });
    } catch {
      // Ignore during shutdown
    }
  }

  public async tick(): Promise<void> {
    if (this.isTicking || !this.isRunning) return;
    this.isTicking = true;

    try {
      const hasLease = await this.acquireLease();
      if (!hasLease) return;

      const match = await prisma.match.findUnique({
        where: { id: DEMO_MATCH_ID },
        select: { id: true, status: true, simPaused: true },
      });

      if (!match || match.simPaused) return;

      if (match.status === "COMPLETED") {
        const now = Date.now();
        if (!this.pendingRestartAt) {
          this.pendingRestartAt = now + env.SIMULATOR_RESTART_DELAY_MS;
          logger.info("Demo match completed; scheduling automatic next cycle", {
            restartInMs: env.SIMULATOR_RESTART_DELAY_MS,
          });
          return;
        }
        if (now >= this.pendingRestartAt) {
          this.pendingRestartAt = null;
          await restartDemoCycle(DEMO_MATCH_ID);
          logger.info("Demo match new cycle started");
        }
        return;
      }

      this.pendingRestartAt = null;
      await recordDelivery(DEMO_MATCH_ID);
    } catch (err) {
      logger.warn("Simulator tick failed safely (will retry next interval)", {
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      this.isTicking = false;
    }
  }
}

export const demoSimulator = new DemoSimulatorService();

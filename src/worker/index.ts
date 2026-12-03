import os from "os";
import { logger } from "@/lib/logger";
import {
  claimNextQueuedJob,
  executeRenderJob,
  recoverStaleRenderJobs,
} from "@/lib/worker/render-worker";

const WORKER_ID = `worker-${os.hostname()}-${process.pid}`;
const POLL_INTERVAL_MS = 2000;
const RUN_ONCE = process.argv.includes("--once");

let shuttingDown = false;

async function loop() {
  logger.info("LaunchForge dedicated render worker started", {
    workerId: WORKER_ID,
    runOnce: RUN_ONCE,
  });
  await recoverStaleRenderJobs(90).catch((err) => {
    logger.warn("Initial stale-job recovery error", { error: String(err) });
  });

  let ticks = 0;
  while (!shuttingDown) {
    try {
      ticks++;
      if (ticks % 15 === 0) {
        const recovered = await recoverStaleRenderJobs(90);
        if (recovered > 0) {
          logger.warn("Recovered stale render jobs", { count: recovered });
        }
      }

      const jobId = await claimNextQueuedJob(WORKER_ID);
      if (jobId) {
        logger.info("Worker claimed render job", { workerId: WORKER_ID, jobId });
        await executeRenderJob(jobId, WORKER_ID).catch((err) => {
          logger.error("Worker job execution failed", {
            workerId: WORKER_ID,
            jobId,
            error: String(err),
          });
        });
        continue;
      }
      if (RUN_ONCE) {
        break;
      }
    } catch (err) {
      logger.error("Worker poll loop error", { error: String(err) });
      if (RUN_ONCE) break;
    }

    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }

  logger.info("LaunchForge dedicated render worker stopped gracefully", {
    workerId: WORKER_ID,
  });
}

process.on("SIGINT", () => {
  shuttingDown = true;
});
process.on("SIGTERM", () => {
  shuttingDown = true;
});

loop().catch((err) => {
  logger.error("Fatal worker failure", { error: String(err) });
  process.exit(1);
});

import { createApp } from "./app";
import { config, validateProductionEnv } from "./config/index";
import { logger } from "./config/logger";
import { getRedis, closeRedis } from "./config/redis";
import { startScheduler, stopScheduler } from "./modules/scheduler/scheduler";
import { getDMQueue } from "./modules/automations/dm-queue.worker";
import { getReminderQueue } from "./modules/scheduler/reminder.worker";


async function bootstrap() {
  // Warm up Redis
  try {
    await getRedis().ping();
    logger.info("Redis connection established");
  } catch (err) {
    logger.warn({ err }, "Redis unavailable — some features will be degraded");
  }

  validateProductionEnv();

  const app = createApp();

  const server = app.listen(config.port, () => {
    logger.info(
      { port: config.port, env: config.env, apiVersion: config.apiVersion },
      `🚀 DripLink API server started`
    );
  });

  // Start background workers
  try {
    getDMQueue();
    logger.info("DM sender queue worker started");
  } catch (err) {
    logger.warn({ err }, "DM queue worker failed to start");
  }

  try {
    getReminderQueue();
    logger.info("Payment reminder queue worker started");
  } catch (err) {
    logger.warn({ err }, "Reminder queue worker failed to start");
  }

  // Start cron scheduler
  startScheduler();

  // Graceful shutdown
  async function shutdown(signal: string) {
    logger.info({ signal }, "Shutdown signal received — closing gracefully");
    stopScheduler();

    server.close(async (err) => {
      if (err) { logger.error({ err }, "Error during server close"); process.exit(1); }

      try {
        const dmQueue = getDMQueue();
        await dmQueue.close();
        const reminderQueue = getReminderQueue();
        await reminderQueue.close();
        logger.info("Bull queues closed");
      } catch (err) {
        logger.warn({ err }, "Queue close had errors");
      }

      await closeRedis();
      logger.info("Graceful shutdown complete");
      process.exit(0);
    });

    setTimeout(() => {
      logger.error("Forced shutdown after 30s timeout");
      process.exit(1);
    }, 30_000);
  }

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT",  () => shutdown("SIGINT"));
  process.on("unhandledRejection", (reason) =>
    logger.error({ reason }, "Unhandled promise rejection")
  );
  process.on("uncaughtException", (err) => {
    logger.fatal({ err }, "Uncaught exception — shutting down");
    process.exit(1);
  });
}

bootstrap().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

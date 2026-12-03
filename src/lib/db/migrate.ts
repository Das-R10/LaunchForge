import { getDb } from "./client";
import { logger } from "../logger";

async function main() {
  const db = await getDb();
  logger.info("Database migration complete", { mode: db.mode });
  process.exit(0);
}

main().catch((err) => {
  logger.error("Database migration failed", { error: String(err) });
  process.exit(1);
});

import fs from "fs";
import path from "path";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import { getServerEnv } from "@/lib/env";
import { CORE_SCHEMA_SQL } from "./schema-sql";
import { logger } from "@/lib/logger";

export interface DbAdapter {
  mode: "postgres" | "pglite-local";
  query: <T = Record<string, unknown>>(
    sql: string,
    params?: unknown[]
  ) => Promise<{ rows: T[]; rowCount: number }>;
}

const globalForDb = globalThis as unknown as {
  __launchforgeDb?: Promise<DbAdapter>;
};

async function initializeDb(): Promise<DbAdapter> {
  const env = getServerEnv();

  if (env.databaseUrl) {
    const pool = new Pool({
      connectionString: env.databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
    });
    await pool.query(CORE_SCHEMA_SQL);
    logger.info("Connected to PostgreSQL database");
    return {
      mode: "postgres",
      query: async <T = Record<string, unknown>>(
        sql: string,
        params: unknown[] = []
      ) => {
        const res = await pool.query(sql, params);
        return { rows: res.rows as T[], rowCount: res.rowCount ?? res.rows.length };
      },
    };
  }

  const isTestEnv = Boolean(process.env.VITEST);
  const dataDir = path.resolve(process.cwd(), "data", "pgdata");
  if (!isTestEnv) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const pglite = isTestEnv ? new PGlite() : new PGlite(dataDir);
  await pglite.waitReady;
  await pglite.exec(CORE_SCHEMA_SQL);
  logger.info("Initialized embedded PGlite PostgreSQL database", {
    dataDir: isTestEnv ? "memory://vitest" : dataDir,
  });

  return {
    mode: "pglite-local",
    query: async <T = Record<string, unknown>>(
      sql: string,
      params: unknown[] = []
    ) => {
      const res = await pglite.query<T>(sql, params);
      return {
        rows: res.rows,
        rowCount: res.affectedRows ?? res.rows.length,
      };
    },
  };
}

export async function getDb(): Promise<DbAdapter> {
  if (!globalForDb.__launchforgeDb) {
    globalForDb.__launchforgeDb = initializeDb();
  }
  return globalForDb.__launchforgeDb;
}

export async function dbQuery<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const db = await getDb();
  const res = await db.query<T>(sql, params);
  return res.rows;
}

export async function dbQueryOne<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T | null> {
  const rows = await dbQuery<T>(sql, params);
  return rows[0] ?? null;
}

import crypto from "crypto";
import { describe, expect, it } from "vitest";
import {
  createOrEnsureUser,
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth/session";
import { dbQuery, dbQueryOne } from "@/lib/db/client";

describe("Auth & Database Persistence", () => {
  it("hashes passwords and verifies signed session tokens", () => {
    const hash = hashPassword("LaunchForge#2026");
    expect(verifyPassword("LaunchForge#2026", hash)).toBe(true);
    expect(verifyPassword("wrong-password", hash)).toBe(false);

    const token = signSessionToken(
      "11111111-1111-1111-1111-111111111111",
      "creator@launchforge.ai"
    );
    const decoded = verifySessionToken(token);
    expect(decoded?.sub).toBe("11111111-1111-1111-1111-111111111111");
    expect(decoded?.email).toBe("creator@launchforge.ai");
  });

  it("persists users and owned projects in PostgreSQL/PGlite", async () => {
    const email = `auth-${Date.now()}-${Math.random().toString(16).slice(2)}@launchforge.test`;
    const user = await createOrEnsureUser({
      email,
      name: "Studio Creator",
      password: "Password123!",
    });
    expect(user.email).toBe(email);

    const pid = crypto.randomUUID();
    await dbQuery(
      `INSERT INTO projects (id, user_id, name, status, source_types)
       VALUES ($1, $2, 'Sample Project', 'draft', '["manual"]'::jsonb)`,
      [pid, user.id]
    );
    const project = await dbQueryOne<{ id: string }>(
      `SELECT id FROM projects WHERE id = $1 AND user_id = $2`,
      [pid, user.id]
    );
    expect(project?.id).toBe(pid);

    await dbQuery(`DELETE FROM users WHERE id = $1`, [user.id]);
  });
});

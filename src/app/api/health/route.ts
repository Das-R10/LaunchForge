import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client";
import { getProviderCapabilities } from "@/lib/env";

export async function GET() {
  try {
    const db = await getDb();
    await db.query("SELECT 1 AS ok");
    return NextResponse.json({
      status: "ok",
      capabilities: getProviderCapabilities(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { status: "error", error: String(err) },
      { status: 500 }
    );
  }
}

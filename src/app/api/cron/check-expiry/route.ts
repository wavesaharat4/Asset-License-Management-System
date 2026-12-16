import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { runExpiryCheck } from "@/lib/expiry-checker";

export async function GET(request: Request) {
  return POST(request);
}

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") || "";
  const bearerToken = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  let authorized = false;

  if (cronSecret && bearerToken && bearerToken === cronSecret) {
    authorized = true;
  } else {
    const session = await getSession();
    if (session?.role === "ADMIN") {
      authorized = true;
    }
  }

  if (!authorized) {
    return NextResponse.json(
      { error: "Unauthorized: Requires CRON_SECRET or ADMIN role" },
      { status: 401 }
    );
  }

  try {
    const summary = await runExpiryCheck();
    return NextResponse.json({ ok: true, summary });
  } catch (err) {
    console.error("Cron expiry check error:", err);
    return NextResponse.json(
      { error: "Failed to run expiry check" },
      { status: 500 }
    );
  }
}

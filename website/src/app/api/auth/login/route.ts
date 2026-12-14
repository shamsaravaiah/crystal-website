import { NextResponse } from "next/server";
import { createSession, validateCredentials } from "@/lib/auth";
import {
  checkLoginRateLimit,
  clearLoginAttempts,
  recordFailedLogin,
} from "@/lib/rate-limit";
import { clientKey, isSameOriginRequest } from "@/lib/security";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const ip = clientKey(request);
  const rateKey = `login:${ip}`;
  const limit = checkLoginRateLimit(rateKey);

  if (!limit.ok) {
    return NextResponse.json(
      {
        error: "Too many login attempts. Try again later.",
        retryAfterSec: limit.retryAfterSec,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(limit.retryAfterSec),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const body = await request.json().catch(() => null);
  const username = String(body?.username || "").slice(0, 64);
  const password = String(body?.password || "").slice(0, 128);

  if (!username || !password || password.length < 12) {
    recordFailedLogin(rateKey);
    await new Promise((r) => setTimeout(r, 400 + Math.floor(Math.random() * 300)));
    return NextResponse.json(
      { error: "Invalid credentials" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const valid = await validateCredentials(username, password);

  if (!valid) {
    recordFailedLogin(rateKey);
    await new Promise((r) => setTimeout(r, 400 + Math.floor(Math.random() * 300)));
    return NextResponse.json(
      { error: "Invalid credentials" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  clearLoginAttempts(rateKey);
  await createSession();
  return NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}

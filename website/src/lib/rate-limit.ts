import fs from "fs";
import path from "path";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const LOCKOUT_MS = 30 * 60 * 1000; // 30 minutes

type AttemptState = {
  attempts: number;
  firstAttemptAt: number;
  lockedUntil: number | null;
};

type Store = Record<string, AttemptState>;

const memory = new Map<string, AttemptState>();
const storePath = path.join(process.cwd(), "data", "login-attempts.json");

function loadFromDisk(): Store {
  try {
    if (!fs.existsSync(storePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(storePath, "utf8")) as Store;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveToDisk() {
  try {
    const dir = path.dirname(storePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const data: Store = Object.fromEntries(memory.entries());
    const tmp = `${storePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data));
    fs.renameSync(tmp, storePath);
  } catch {
    // Ephemeral/read-only disk: keep in-memory only
  }
}

function hydrate() {
  if (memory.size > 0) return;
  const disk = loadFromDisk();
  for (const [key, value] of Object.entries(disk)) {
    memory.set(key, value);
  }
}

function getState(key: string) {
  hydrate();
  return memory.get(key);
}

function setState(key: string, state: AttemptState) {
  memory.set(key, state);
  saveToDisk();
}

function deleteState(key: string) {
  memory.delete(key);
  saveToDisk();
}

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; retryAfterSec: number };

export function checkLoginRateLimit(key: string): RateLimitResult {
  const now = Date.now();
  const row = getState(key);

  if (row?.lockedUntil && row.lockedUntil > now) {
    return {
      ok: false,
      retryAfterSec: Math.ceil((row.lockedUntil - now) / 1000),
    };
  }

  if (!row) {
    return { ok: true, remaining: MAX_ATTEMPTS };
  }

  if (now - row.firstAttemptAt > WINDOW_MS) {
    deleteState(key);
    return { ok: true, remaining: MAX_ATTEMPTS };
  }

  if (row.attempts >= MAX_ATTEMPTS) {
    const lockedUntil = now + LOCKOUT_MS;
    setState(key, { ...row, lockedUntil });
    return { ok: false, retryAfterSec: Math.ceil(LOCKOUT_MS / 1000) };
  }

  return { ok: true, remaining: MAX_ATTEMPTS - row.attempts };
}

export function recordFailedLogin(key: string) {
  const now = Date.now();
  const row = getState(key);

  if (!row || now - row.firstAttemptAt > WINDOW_MS) {
    setState(key, {
      attempts: 1,
      firstAttemptAt: now,
      lockedUntil: null,
    });
    return;
  }

  const nextAttempts = row.attempts + 1;
  setState(key, {
    attempts: nextAttempts,
    firstAttemptAt: row.firstAttemptAt,
    lockedUntil: nextAttempts >= MAX_ATTEMPTS ? now + LOCKOUT_MS : null,
  });
}

export function clearLoginAttempts(key: string) {
  deleteState(key);
}

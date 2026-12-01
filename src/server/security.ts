import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import Redis from "ioredis";

const derive = promisify(scrypt);
const dummy = `${"2".repeat(32)}:${"0".repeat(128)}`;
let redis: Redis | undefined;
const localLimits = new Map<string, { hits: number; expires: number }>();

export class AppError extends Error {
  constructor(message: string, public readonly status = 400) {
    super(message);
  }
}

export async function hashPassword(value: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await derive(value, salt, 64) as Buffer).toString("hex")}`;
}

export async function verifyPassword(value: string, hash: string | null | undefined) {
  const [salt, expected] = (hash ?? dummy).split(":");
  const calculated = await derive(value, salt, 64) as Buffer;
  return timingSafeEqual(calculated, Buffer.from(expected, "hex")) && Boolean(hash);
}

export function clientKey(headers: Headers) {
  if (process.env.TRUST_PROXY_HEADERS !== "true") return "unidentified-client";
  return headers.get("x-real-ip")?.trim() ?? headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "unidentified-client";
}

export async function limit(key: string, max: number, seconds: number) {
  if (process.env.REDIS_URL) {
    redis ??= new Redis(process.env.REDIS_URL, { connectTimeout: 3000, maxRetriesPerRequest: 1 });
    const hits = await redis.eval(
      "local n = redis.call('INCR', KEYS[1]); if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]); end; return n",
      1, `mysteryvault:limit:${key}`, seconds);
    if (Number(hits) > max) throw new AppError("Too many requests. Try again shortly.", 429);
    return;
  }
  const now = Date.now();
  if (localLimits.size >= 5000) {
    for (const [id, value] of localLimits) if (value.expires <= now) localLimits.delete(id);
    if (localLimits.size >= 5000 && !localLimits.has(key)) throw new AppError("Too many requests. Try again shortly.", 429);
  }
  const previous = localLimits.get(key);
  const entry = previous && previous.expires > now ? previous : { hits: 0, expires: now + seconds * 1000 };
  entry.hits++;
  localLimits.set(key, entry);
  if (entry.hits > max) throw new AppError("Too many requests. Try again shortly.", 429);
}

export function verifyOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const expected = process.env.APP_URL ? new URL(process.env.APP_URL).origin : new URL(request.url).origin;
  if (!origin || origin !== expected) throw new AppError("This request did not originate from MysteryVault.", 403);
}

export async function jsonBody(request: Request, max = 32000): Promise<unknown> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) throw new AppError("Expected JSON.", 415);
  const reader = request.body?.getReader();
  if (!reader) throw new AppError("Missing request body.");
  let size = 0;
  let body = "";
  const decoder = new TextDecoder();
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > max) throw new AppError("Request exceeds the size limit.", 413);
      body += decoder.decode(part.value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError("Invalid JSON.");
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export function apiError(error: unknown) {
  if (error instanceof AppError) return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof Error && error.name === "ZodError") return Response.json({ error: "Some of the submitted information is invalid." }, { status: 400 });
  console.error("MysteryVault request failed", error instanceof Error ? error.name : "UnknownError");
  return Response.json({ error: "Something went wrong. Try again shortly." }, { status: 500 });
}

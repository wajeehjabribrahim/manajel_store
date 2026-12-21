import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/**
 * Per-IP limits, tuned for carrier-grade NAT: mobile networks in Palestine put
 * many real customers behind one public IP, so a limit tight enough to stop a
 * single abuser can lock out an entire neighbourhood. These are set to stop
 * scripted abuse while leaving normal shared-IP traffic well clear of them.
 */
export const RATE_LIMITS = {
  register: { limit: 20, windowMs: HOUR },
  contact: { limit: 15, windowMs: 10 * MINUTE },
  orderCreate: { limit: 100, windowMs: HOUR },
  // "Notify me when back in stock" writes a DB row and emails the admin, so it
  // needs its own cap — /api/products isn't covered by the middleware limiter.
  stockNotify: { limit: 10, windowMs: 10 * MINUTE },
} as const;

/**
 * DB-backed fixed-window rate limiter.
 * Survives restarts/deploys and works across serverless instances,
 * unlike the in-memory limiter in middleware (kept as a first layer).
 *
 * Fails open on DB errors so an outage never blocks legitimate traffic.
 */
export async function checkDbRateLimit(
  key: string,
  limit: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const now = new Date();

  try {
    const bucket = await prisma.rateLimitBucket.findUnique({ where: { key } });

    if (!bucket || bucket.resetAt <= now) {
      await prisma.rateLimitBucket.upsert({
        where: { key },
        update: { count: 1, resetAt: new Date(now.getTime() + windowMs) },
        create: { key, count: 1, resetAt: new Date(now.getTime() + windowMs) },
      });
      return { allowed: true, retryAfterSeconds: 0 };
    }

    if (bucket.count >= limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((bucket.resetAt.getTime() - now.getTime()) / 1000)
        ),
      };
    }

    await prisma.rateLimitBucket.update({
      where: { key },
      data: { count: { increment: 1 } },
    });
    return { allowed: true, retryAfterSeconds: 0 };
  } catch (error) {
    console.error("[rateLimit] DB error, failing open:", error);
    return { allowed: true, retryAfterSeconds: 0 };
  }
}

export function getRequestIp(req: Request | NextRequest): string {
  // The leftmost x-forwarded-for entry is whatever the client sent, so trusting
  // it first let an attacker rotate the header to dodge per-IP limits. Prefer
  // values the hosting platform sets and the client can't forge: NextRequest.ip
  // (populated by Vercel with the true client IP) and x-real-ip (set by the
  // proxy). Fall back to x-forwarded-for only when neither is present (local).
  const platformIp = (req as NextRequest).ip;
  if (platformIp) {
    return platformIp;
  }

  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || "unknown";
  }
  return "unknown";
}

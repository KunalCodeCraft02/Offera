import { db } from "@/db";
import { claims, users } from "@/db/schema";
import { eq } from "@/db/query";
import { handle, ok, readBody, ApiError, rateLimit, clientIp, require } from "@/lib/http";
import { getSession, clearRoleSessionCookie } from "@/lib/auth";

export const runtime = "nodejs";

export const POST = handle(async (req) => {
  const session = require(await getSession(req, ["CUSTOMER"]), ["CUSTOMER"]);
  await rateLimit(`del:${clientIp(req)}:${session.uid}`, 3, 10 * 60000);
  const b = await readBody(req);
  if (b.action !== "delete-account") throw new ApiError("Unknown action.");
  await db.update(claims)
    .set({ customerName: "Deleted Customer", customerPhone: "deleted", customerId: null })
    .where(eq(claims.customerId, session.uid));
  await db.update(users).set({ active: false, status: "DELETED", sessionVersion: Number(session.sessionVersion || 0) + 1 }).where(eq(users.id, session.uid));
  return clearRoleSessionCookie(Response.json({ ok: true }), req, "CUSTOMER");
});

export const PATCH = handle(async (req) => {
  const session = require(await getSession(req, ["CUSTOMER"]), ["CUSTOMER"]);
  const body = await readBody(req);
  const name = String(body.name || "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 60) throw new ApiError("Enter a valid full name.");
  const [user] = await db.update(users).set({ name, updatedAt: new Date() }).where(eq(users.id, session.uid)).returning();
  return ok({ user: { uid: user.id, name: user.name, phone: user.phone, role: user.role } });
});
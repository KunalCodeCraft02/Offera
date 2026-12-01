import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { db } from "@/db";
import { customers, merchants, users } from "@/db/schema";
import { eq } from "@/db/query";

const secretValue = process.env.JWT_SECRET;
const SECRET = new TextEncoder().encode(secretValue || "");
function assertSecret() {
  if (!secretValue || Buffer.byteLength(secretValue) < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 bytes. Use the same secret across server restarts and instances.");
  }
}
export const COOKIES = {
  CUSTOMER: "dl_customer_session",
  MERCHANT: "dl_merchant_session",
  ADMIN: "dl_admin_session",
};

function cookieForRole(role) {
  return COOKIES[role] || null;
}

export async function signSession(payload) {
  assertSecret();
  const maxAge = sessionMaxAge(payload.role);
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(
    `${maxAge}s`
  ).sign(SECRET);
}

function configuredSeconds(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isSafeInteger(value) && value > 0 ? value : fallback;
}

function sessionMaxAge(role) {
  return role === "ADMIN"
    ? configuredSeconds("ADMIN_SESSION_MAX_AGE_SECONDS", 8 * 60 * 60)
    : configuredSeconds("SESSION_MAX_AGE_SECONDS", 7 * 24 * 60 * 60);
}

export async function getSession(req, expectedRoles) {
  try {
    assertSecret();
    const cookieNames = expectedRoles?.length
      ? expectedRoles.map(cookieForRole).filter(Boolean)
      : Object.values(COOKIES);
    const entry = cookieNames.map((name) => [name, req.cookies?.get(name)?.value]).find(([, value]) => value);
    const token = entry?.[1];
    if (!token) return null;
    const { payload } = await jwtVerify(token, SECRET);
    const accountTable = payload.role === "CUSTOMER" ? customers : users;
    const [user] = await db.select().from(accountTable).where(eq(accountTable.id, payload.uid));
    if (!user || !user.active || user.status === "SUSPENDED" || (expectedRoles && !expectedRoles.includes(user.role))) return null;
    if (Number(user.sessionVersion || 0) !== Number(payload.sv || 0)) return null;
    if (user.lockedUntil && new Date(user.lockedUntil) > new Date()) return null;
    return {
      uid: user.id, role: user.role, name: user.name, email: user.email, phone: user.phone,
      mustChangePassword: Boolean(user.mustChangePassword), phoneVerified: Boolean(user.phoneVerified),
    };
  } catch {
    return null;
  }
}

export async function getMerchantFor(session) {
  if (!session) return null;
  const [m] = await db.select().from(merchants).where(eq(merchants.userId, session.uid));
  return m || null;
}

export function hashPassword(pw) {
  return bcrypt.hashSync(pw, 10);
}

export function verifyPassword(pw, hash) {
  return bcrypt.compareSync(pw, hash);
}

export function cookieOptions(req) {
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim().toLowerCase();
  const domain = process.env.SESSION_COOKIE_DOMAIN?.trim();
  return {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    ...(domain ? { domain } : {}),
    secure: process.env.NODE_ENV === "production" || proto === "https",
  };
}

export function sessionCookieOptions(req, maxAge) {
  return { ...cookieOptions(req), maxAge };
}

export function csrfToken() {
  return crypto.randomUUID().replace(/-/g, "");
}

export async function setSessionCookie(res, req, session) {
  const maxAge = sessionMaxAge(session.role);
  const token = await signSession({ uid: session.uid, role: session.role, sv: session.sessionVersion || 0 });
  for (const [role, name] of Object.entries(COOKIES)) {
    if (role !== session.role) res.cookies.set(name, "", { ...cookieOptions(req), maxAge: 0 });
  }
  res.cookies.set(cookieForRole(session.role), token, sessionCookieOptions(req, maxAge));
  const tokenValue = csrfToken();
  res.cookies.set("dl_csrf", tokenValue, { ...sessionCookieOptions(req, maxAge), httpOnly: false });
  return res;
}

export function clearSessionCookies(res, req) {
  Object.values(COOKIES).forEach((name) => res.cookies.set(name, "", { ...cookieOptions(req), maxAge: 0 }));
  res.cookies.set("dl_csrf", "", { ...cookieOptions(req), httpOnly: false, maxAge: 0 });
  return res;
}

export function clearRoleSessionCookie(res, req, role) {
  const name = cookieForRole(role);
  if (name) res.cookies.set(name, "", { ...cookieOptions(req), maxAge: 0 });
  res.cookies.set("dl_csrf", "", { ...cookieOptions(req), httpOnly: false, maxAge: 0 });
  return res;
}

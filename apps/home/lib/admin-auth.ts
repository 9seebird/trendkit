import { cookies } from "next/headers";
import crypto from "crypto";

const COOKIE_NAME = "trendkit_admin_session";
const SESSION_MAX_AGE_SECONDS = 60 * 30;

type SessionPayload = {
  role: "admin";
  exp: number;
};

function getSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD;
  if (!secret || secret === "[SENSITIVE]") throw new Error("관리자 인증 설정이 필요합니다.");
  return secret;
}

function sign(value: string) {
  return crypto.createHmac("sha256", getSecret()).update(value).digest("base64url");
}

export function getAdminPassword() {
  const password = process.env.ADMIN_PASSWORD;
  return password && password !== "[SENSITIVE]" ? password : null;
}

export function matchesAdminPassword(value: unknown) {
  const expected = getAdminPassword();
  if (!expected || typeof value !== "string") return false;
  const digest = (text: string) => crypto.createHash("sha256").update(text).digest();
  return crypto.timingSafeEqual(digest(value), digest(expected));
}

export function createSessionToken() {
  const payload: SessionPayload = {
    role: "admin",
    exp: Date.now() + SESSION_MAX_AGE_SECONDS * 1000,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function verifySessionToken(token?: string) {
  if (!token) return false;
  try {
    const [body, signature, extra] = token.split(".");
    if (!body || !signature || extra) return false;
    const expected = Buffer.from(sign(body)), actual = Buffer.from(signature);
    if (actual.length !== expected.length || !crypto.timingSafeEqual(expected, actual)) return false;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf-8")) as SessionPayload;
    return payload.role === "admin" && Number.isFinite(payload.exp) && payload.exp > Date.now();
  } catch {
    return false;
  }
}

export async function setAdminCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearAdminCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export async function isAdminLoggedIn() {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(COOKIE_NAME)?.value);
}

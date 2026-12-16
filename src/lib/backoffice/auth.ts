import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "be_backoffice_session";
const SESSION_SECONDS = 8 * 60 * 60;

function secret() {
  const value = process.env.BACKOFFICE_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("BACKOFFICE_SESSION_SECRET must contain at least 32 characters.");
  return value;
}

function signature(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function createBackofficeSessionToken() {
  const payload = Buffer.from(JSON.stringify({ role: "staff", exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS })).toString("base64url");
  return payload + "." + signature(payload);
}

export function isValidBackofficeSession(token: string | undefined) {
  if (!token) return false;
  const [payload, supplied, extra] = token.split(".");
  if (!payload || !supplied || extra) return false;
  let expected: string;
  try { expected = signature(payload); } catch { return false; }
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { role?: string; exp?: number };
    return decoded.role === "staff" && typeof decoded.exp === "number" && decoded.exp > Math.floor(Date.now() / 1000);
  } catch { return false; }
}

export async function hasBackofficeAccess() {
  const jar = await cookies();
  return isValidBackofficeSession(jar.get(COOKIE_NAME)?.value);
}

export const backofficeCookieName = COOKIE_NAME;
export const backofficeSessionSeconds = SESSION_SECONDS;

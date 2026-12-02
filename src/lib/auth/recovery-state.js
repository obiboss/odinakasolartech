import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const RECOVERY_STATE_COOKIE = "odinaka-admin-recovery";
export const RECOVERY_STATE_COOKIE_PATH = "/api/auth";
export const RECOVERY_STATE_MAX_AGE = 10 * 60;

function getSigningSecret() {
  const secret = process.env.SUPABASE_RECOVERY_STATE_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error(
      "SUPABASE_RECOVERY_STATE_SECRET must contain at least 32 bytes.",
    );
  }
  return secret;
}

export function getSessionBinding(accessToken) {
  const payload = accessToken.split(".")[1];
  if (!payload) return null;

  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof claims.session_id !== "string" || !claims.session_id) {
      return null;
    }
    return createHash("sha256").update(claims.session_id).digest("hex");
  } catch {
    return null;
  }
}

export function createRecoveryState(userId, accessToken) {
  const sessionBinding = getSessionBinding(accessToken);
  if (!userId || !sessionBinding) {
    throw new Error("The verified Supabase session is missing required claims.");
  }

  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      session: sessionBinding,
      exp: Math.floor(Date.now() / 1000) + RECOVERY_STATE_MAX_AGE,
    }),
  ).toString("base64url");
  const signature = createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");

  return `${payload}.${signature}`;
}

export function verifyRecoveryState(value) {
  if (typeof value !== "string" || value.length > 2048) return null;

  const [payload, signature, extra] = value.split(".");
  if (!payload || !signature || extra) return null;

  const expected = createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest();
  let actual;
  try {
    actual = Buffer.from(signature, "base64url");
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return null;
  }

  try {
    const state = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (
      typeof state.sub !== "string" ||
      typeof state.session !== "string" ||
      !/^[a-f0-9]{64}$/.test(state.session) ||
      !Number.isInteger(state.exp) ||
      state.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return state;
  } catch {
    return null;
  }
}

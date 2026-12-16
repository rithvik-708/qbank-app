// Shared by proxy.ts and server code; uses Web Crypto only.
export const AUTH_COOKIE = "qb_auth";
export const AUTH_MAX_AGE = 60 * 60 * 24 * 60; // 60 days

const enc = new TextEncoder();

async function hmacHex(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

function secrets(): { pin: string; secret: string } | null {
  const pin = process.env.APP_ACCESS_PIN;
  if (!pin) return null;
  return { pin, secret: process.env.APP_COOKIE_SECRET || pin };
}

export function normalizeUser(name: string): string | null {
  const u = name.trim().toLowerCase().replace(/\s+/g, "-");
  return /^[a-z0-9_-]{1,32}$/.test(u) ? u : null;
}

/** Cookie value: "<user>.<hmac(secret, user:pin)>". Changing the PIN logs everyone out. */
export async function makeToken(user: string): Promise<string> {
  const s = secrets();
  if (!s) throw new Error("APP_ACCESS_PIN is not set");
  return `${user}.${await hmacHex(s.secret, `${user}:${s.pin}`)}`;
}

export async function verifyToken(token: string | undefined | null): Promise<string | null> {
  const s = secrets();
  if (!s || !token) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const user = token.slice(0, dot);
  if (!normalizeUser(user)) return null;
  const expected = await hmacHex(s.secret, `${user}:${s.pin}`);
  const got = token.slice(dot + 1);
  if (got.length !== expected.length) return null;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0 ? user : null;
}

import { NextResponse } from "next/server";
import { timingSafeEqual, createHash } from "node:crypto";
import { AUTH_COOKIE, AUTH_MAX_AGE, makeToken, normalizeUser } from "@/lib/auth";

const sha = (s: string) => createHash("sha256").update(s).digest();

export async function POST(req: Request) {
  const pin = process.env.APP_ACCESS_PIN;
  if (!pin) return NextResponse.json({ error: "APP_ACCESS_PIN is not configured on the server" }, { status: 500 });

  const body = await req.json().catch(() => ({}));
  const user = normalizeUser(String(body.name ?? ""));
  if (!user) return NextResponse.json({ error: "Name: 1–32 letters, digits, - or _" }, { status: 400 });

  if (!timingSafeEqual(sha(String(body.pin ?? "")), sha(pin))) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return NextResponse.json({ error: "Wrong PIN" }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true, user });
  res.cookies.set(AUTH_COOKIE, await makeToken(user), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: AUTH_MAX_AGE,
  });
  return res;
}

import "server-only";
import { NextResponse } from "next/server";
import { currentUser } from "./session";

/** For route handlers: the signed-in user, or a 401 response to return as-is. */
export async function apiUser(): Promise<{ user: string; error?: never } | { user?: never; error: NextResponse }> {
  const user = await currentUser();
  return user ? { user } : { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
}

export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Positive integer id from a route param, or null. */
export function intId(v: string): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export async function readJson<T>(req: Request): Promise<Partial<T>> {
  return ((await req.json().catch(() => null)) ?? {}) as Partial<T>;
}

import { NextResponse } from "next/server";
import { apiUser, bad, readJson } from "@/lib/apiUser";
import { query } from "@/lib/db";
import type { Folder } from "@/lib/types";

export async function GET() {
  const { user, error } = await apiUser();
  if (error) return error;
  const folders = await query<Folder>(
    `SELECT f.id, f.name, COUNT(n.id)::int AS n FROM notebook_folders f
       LEFT JOIN notes n ON n.folder_id = f.id
      WHERE f.user_id = $1 GROUP BY f.id ORDER BY lower(f.name)`,
    [user],
  );
  return NextResponse.json({ folders });
}

export async function POST(req: Request) {
  const { user, error } = await apiUser();
  if (error) return error;
  const name = String((await readJson<{ name: string }>(req)).name ?? "").trim().slice(0, 80);
  if (!name) return bad("Folder name is required.");
  // Returns the existing folder when the name is taken, so "save to <subject>" is idempotent.
  const [folder] = await query<Folder>(
    `INSERT INTO notebook_folders (user_id, name) VALUES ($1, $2)
     ON CONFLICT (user_id, name) DO UPDATE SET name = EXCLUDED.name
     RETURNING id, name, 0 AS n`,
    [user, name],
  );
  return NextResponse.json({ folder }, { status: 201 });
}

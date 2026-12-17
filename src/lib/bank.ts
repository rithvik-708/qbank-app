import "server-only";
import { query } from "./db";
import { USER_STATE_CTES } from "./blocks";

/** Question Bank: browse, search and answer any question outside a test session. */

export const BANK_STATUSES = [
  ["all", "All"],
  ["unused", "Unused"],
  ["correct", "Correct"],
  ["incorrect", "Incorrect"],
  ["flagged", "Flagged"],
  ["omitted", "Omitted"],
] as const;
export type BankStatus = (typeof BANK_STATUSES)[number][0];
export const PAGE_SIZE = 25;

export type BankFilters = {
  q: string;
  deck: number | null;
  subject: string;
  system: string;
  status: BankStatus;
  page: number;
};

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function parseFilters(sp: Params): BankFilters {
  const status = one(sp.status) as BankStatus;
  const page = Math.floor(Number(one(sp.page)));
  return {
    q: one(sp.q).trim().slice(0, 200),
    deck: Number(one(sp.deck)) || null,
    subject: one(sp.subject).slice(0, 200),
    system: one(sp.system).slice(0, 200),
    status: BANK_STATUSES.some(([s]) => s === status) ? status : "all",
    page: page > 0 ? page : 1,
  };
}

/** Query string for the filters (page left out unless asked for); empty values dropped. */
export function filterQuery(f: BankFilters, extra: Record<string, string | number> = {}): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.deck) p.set("deck", String(f.deck));
  if (f.subject) p.set("subject", f.subject);
  if (f.system) p.set("system", f.system);
  if (f.status !== "all") p.set("status", f.status);
  for (const [k, v] of Object.entries(extra)) p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** WHERE clause and params for the filters; the user is $1 (for USER_STATE_CTES). */
function where(user: string, f: BankFilters): { sql: string; params: unknown[] } {
  const params: unknown[] = [user];
  const w: string[] = [];
  const add = (sql: (p: string) => string, v: unknown) => {
    params.push(v);
    w.push(sql(`$${params.length}`));
  };
  if (f.q) {
    add(
      (p) => `(q.external_qid = ${p} OR q.id::text = ${p} OR q.stem_md ILIKE '%' || ${p} || '%'
              OR q.explanation_md ILIKE '%' || ${p} || '%' OR q.options_json::text ILIKE '%' || ${p} || '%')`,
      f.q,
    );
  }
  if (f.deck) add((p) => `q.deck_id = ${p}`, f.deck);
  if (f.subject) add((p) => `COALESCE(q.subject, '') = ${p}`, f.subject);
  if (f.system) add((p) => `COALESCE(q.system_tag, '') = ${p}`, f.system);
  if (f.status === "unused") w.push("ans.question_id IS NULL AND om.question_id IS NULL");
  if (f.status === "correct") w.push("ans.is_correct = true");
  if (f.status === "incorrect") w.push("ans.is_correct = false");
  if (f.status === "flagged") w.push("fl.is_flagged = true");
  if (f.status === "omitted") w.push("om.question_id IS NOT NULL");
  return { sql: w.length ? `WHERE ${w.join(" AND ")}` : "", params };
}

const FROM = `FROM questions q
  LEFT JOIN ans ON ans.question_id = q.id
  LEFT JOIN fl  ON fl.question_id  = q.id
  LEFT JOIN om  ON om.question_id  = q.id`;

/** Exact ID matches first, then by id. */
const ORDER = (f: BankFilters, params: unknown[]) => {
  if (!f.q) return "ORDER BY q.id";
  params.push(f.q);
  return `ORDER BY (q.external_qid = $${params.length}) DESC, q.id`;
};

export type BankRow = {
  id: number;
  external_qid: string | null;
  subject: string | null;
  system_tag: string | null;
  snippet: string;
  n_media: number;
  is_correct: boolean | null;
  flagged: boolean;
  omitted: boolean;
};

export async function listBank(user: string, f: BankFilters): Promise<{ rows: BankRow[]; total: number }> {
  const { sql, params } = where(user, f);
  const [{ total }] = await query<{ total: number }>(`WITH ${USER_STATE_CTES} SELECT COUNT(*)::int AS total ${FROM} ${sql}`, params);
  const p = [...params];
  const order = ORDER(f, p);
  p.push(PAGE_SIZE, (f.page - 1) * PAGE_SIZE);
  const rows = await query<BankRow>(
    `WITH ${USER_STATE_CTES}
     SELECT q.id, q.external_qid, q.subject, q.system_tag,
            LEFT(regexp_replace(q.stem_md, '\\s+', ' ', 'g'), 240) AS snippet,
            jsonb_array_length(COALESCE(q.media_json, '[]'::jsonb))::int AS n_media,
            ans.is_correct, COALESCE(fl.is_flagged, false) AS flagged, om.question_id IS NOT NULL AS omitted
       ${FROM} ${sql} ${order}
      LIMIT $${p.length - 1} OFFSET $${p.length}`,
    p,
  );
  return { rows, total };
}

/** Position of a question in the filtered list, with its neighbours (for Prev/Next). */
export async function neighbours(user: string, f: BankFilters, id: number) {
  const { sql, params } = where(user, f);
  const p = [...params];
  const order = ORDER(f, p);
  p.push(id);
  const [row] = await query<{ prev: number | null; next: number | null; pos: number; total: number }>(
    `WITH ${USER_STATE_CTES}, list AS (
       SELECT q.id, ROW_NUMBER() OVER (${order}) AS pos, COUNT(*) OVER () AS total ${FROM} ${sql}
     ), nb AS (
       SELECT id, pos, total, LAG(id) OVER (ORDER BY pos) AS prev, LEAD(id) OVER (ORDER BY pos) AS next FROM list
     )
     SELECT prev, next, pos::int, total::int FROM nb WHERE id = $${p.length}`,
    p,
  );
  return row ?? null;
}

/** Deck / subject / system values with counts, for the filter dropdowns. */
export async function facets() {
  const [decks, subjects, systems] = await Promise.all([
    query<{ id: number; name: string; n: number }>(
      `SELECT d.id, d.name, COUNT(q.id)::int AS n FROM decks d LEFT JOIN questions q ON q.deck_id = d.id GROUP BY d.id ORDER BY d.name`,
    ),
    query<{ v: string; n: number }>(`SELECT COALESCE(subject, '') AS v, COUNT(*)::int AS n FROM questions GROUP BY 1 ORDER BY 1`),
    query<{ v: string; n: number }>(`SELECT COALESCE(system_tag, '') AS v, COUNT(*)::int AS n FROM questions GROUP BY 1 ORDER BY 1`),
  ]);
  return { decks, subjects, systems };
}

/** The user's current state for one question: last answer's correctness and flag. */
export async function questionState(user: string, id: number) {
  const [s] = await query<{ is_correct: boolean | null; flagged: boolean; answered: boolean }>(
    `WITH ${USER_STATE_CTES}
     SELECT ans.is_correct, COALESCE(fl.is_flagged, false) AS flagged, ans.question_id IS NOT NULL AS answered
       FROM questions q LEFT JOIN ans ON ans.question_id = q.id LEFT JOIN fl ON fl.question_id = q.id
      WHERE q.id = $2`,
    [user, id],
  );
  return s ?? { is_correct: null, flagged: false, answered: false };
}

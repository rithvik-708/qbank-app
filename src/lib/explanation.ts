/** Split the "Educational objective:" paragraph(s) off the end of an explanation. */
export function splitObjective(md: string | null): { body: string; objective: string | null } {
  if (!md) return { body: "", objective: null };
  const m = md.match(/(^|\n)\s*(?:\*\*)?\s*educational objectives?\s*:?\s*(?:\*\*)?\s*:?\s*/i);
  if (!m || m.index == null) return { body: md, objective: null };
  const objective = md.slice(m.index + m[0].length).trim();
  if (!objective) return { body: md, objective: null };
  return { body: md.slice(0, m.index).trim(), objective };
}

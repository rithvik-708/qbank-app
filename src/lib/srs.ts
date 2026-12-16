import "server-only";
import { createEmptyCard, fsrs, generatorParameters, type Card, type Grade } from "ts-fsrs";

const scheduler = fsrs(generatorParameters({ enable_fuzz: true }));

export type Rating = 1 | 2 | 3 | 4; // Again, Hard, Good, Easy
export const RATINGS: Rating[] = [1, 2, 3, 4];

export function newCard(now = new Date()): Card {
  return createEmptyCard(now);
}

/** Cards come back from JSONB with ISO strings for dates. */
function hydrate(json: unknown): Card {
  const c = (json ?? {}) as Card & { due: string | Date; last_review?: string | Date };
  return {
    ...createEmptyCard(),
    ...c,
    due: new Date(c.due ?? Date.now()),
    last_review: c.last_review ? new Date(c.last_review) : undefined,
  };
}

export function review(json: unknown, rating: Rating, now = new Date()): Card {
  return scheduler.next(hydrate(json), now, rating as Grade).card;
}

/** When each rating would bring the card back. */
export function preview(json: unknown, now = new Date()): Record<Rating, string> {
  const card = hydrate(json);
  const out = {} as Record<Rating, string>;
  for (const r of RATINGS) out[r] = scheduler.next(card, now, r as Grade).card.due.toISOString();
  return out;
}

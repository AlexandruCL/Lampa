import type { Spot } from "./table";

export type Box = { left: number; top: number; right: number; bottom: number };
export type Label = { id: string; width: number; height: number; spot: Spot };
type Place = { x: number; y: number; far: number };

const GAP = 2;
const EDGE = 6;
const LINES = [0, 1, 2, 3, 4, 5];
const SHIFTS = [0, 0.35, -0.35, 0.7, -0.7, 1, -1];
/** A name that stands nearer to another card would be read as that card's name. */
const MISREAD = 120;
const TOUCH = 6;
const SWAPPED = 200;
/** Worse than any spot on the screen. */
const NOWHERE = 1e6;

/** The spots a name may take, the nearest to its card first: under the card, above it, beside its foot, then line by line farther. */
function spotsFor({ id, width, height, spot }: Label, others: readonly Label[], room: Box): Place[] {
  const middle = spot.x - width / 2;
  /** The gap between the name and a card. */
  const gap = (s: Spot, x: number, y: number) =>
    Math.hypot(Math.max(0, x - (s.x + s.half), s.x - s.half - (x + width)), Math.max(0, y - s.foot, s.top - (y + height)));
  const line = height + 3;
  const all = LINES.flatMap((n) =>
    [spot.foot + 5 + n * line, spot.top - height - 2 - n * line].flatMap((y, above) =>
      SHIFTS.map((shift) => {
        const x = Math.min(room.right - width - EDGE, Math.max(room.left + EDGE, middle + shift * width));
        const misread = others.some((o) => o.id !== id && gap(o.spot, x, y) + TOUCH < gap(spot, x, y));
        return { x, y, far: n * line + above * 3 + Math.abs(x - middle) * 0.5 + (misread ? MISREAD : 0) };
      }),
    ),
  );
  const beside = spot.half + width / 2 + 3;
  for (const side of [beside, -beside]) {
    const x = middle + side;
    if (x >= room.left + EDGE && x + width <= room.right - EDGE) all.push({ x, y: spot.foot - height, far: 14 });
  }
  return all.filter((p) => p.y - GAP >= room.top && p.y + height - 1 <= room.bottom).sort((a, b) => a.far - b.far);
}

const overlap = (a: Label, p: Place, b: Label, q: Place) =>
  p.x - GAP < q.x + b.width + GAP && p.x + a.width + GAP > q.x - GAP && p.y - GAP < q.y + b.height - 1 && p.y + a.height - 1 > q.y - GAP;
/** Two names one above the other, or side by side, stand in the other order than their cards. */
const swapped = (a: Label, p: Place, b: Label, q: Place) => {
  const across = a.spot.x - b.spot.x;
  const down = a.spot.foot - b.spot.foot;
  const level = Math.abs(across) > Math.abs(down);
  if (level) return Math.abs(p.y - q.y) < 2 * a.height && across * (p.x + a.width / 2 - q.x - b.width / 2) < 0;
  return p.x < q.x + b.width && q.x < p.x + a.width && down * (p.y - q.y) < 0;
};

/** How many arrangements are carried on from one name to the next: a few milliseconds for the eight places. */
const KEEP = 160;

type Arrangement = { at: (Place | null)[]; cost: number };

/**
 * Where the name of each place goes, so that no two overlap, none leaves the free part of the screen and all stand as near to
 * their cards as they can together. A name that finds no spot is left out.
 */
export function placeLabels(labels: readonly Label[], room: Box): ReadonlyMap<string, { x: number; y: number }> {
  let kept: Arrangement[] = [{ at: [], cost: 0 }];
  for (const label of labels) {
    const spots = spotsFor(label, labels, room);
    kept = kept
      .flatMap(({ at, cost }) => {
        const next: Arrangement[] = [{ at: [...at, null], cost: cost + NOWHERE }];
        for (const p of spots) {
          if (at.some((q, i) => q && overlap(label, p, labels[i]!, q))) continue;
          const turned = at.filter((q, i) => q && swapped(label, p, labels[i]!, q)).length;
          next.push({ at: [...at, p], cost: cost + p.far ** 2 + turned * SWAPPED ** 2 });
        }
        return next;
      })
      .sort((a, b) => a.cost - b.cost)
      .slice(0, KEEP);
  }
  return new Map(kept[0]!.at.flatMap((p, i) => (p ? [[labels[i]!.id, p] as const] : [])));
}

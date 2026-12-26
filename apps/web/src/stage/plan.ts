import { MAP_LINES } from "@lampa/shared";

/** A point on the table: x to the east, z to the south, 1 unit is 10 m. */
export type Point = [x: number, z: number];

export const onTable = (lat: number, lng: number): Point => [(lng - 21.2335) * 7758, -(lat - 45.7555) * 11119.5];

/** The sheet of paper: its centre and size on the table. */
export const PAPER = { x: 6, z: -8, w: 330, h: 262 };

export const onPaper = ([x, z]: Point): boolean => Math.abs(x - PAPER.x) < PAPER.w / 2 && Math.abs(z - PAPER.z) < PAPER.h / 2;

const line = (id: "bega" | "ring"): Point[] => MAP_LINES.find((l) => l.id === id)!.points.map(([lat, lng]) => onTable(lat, lng));
export const RIVER = line("bega");
export const RING_ROAD = line("ring");

const LAMP_GAP = 1.6;

/** Places for `count` street lamps, first along the ring road, then along both banks of the Bega. */
export function lampPoints(count: number): Point[] {
  const out: Point[] = [];
  for (const [pts, off] of [[RING_ROAD, 1.5], [RIVER, 3.4], [RIVER, -3.4], [RING_ROAD, -1.5]] as const) {
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1]!;
      const dx = pts[i]![0] - ax;
      const dz = pts[i]![1] - az;
      const len = Math.hypot(dx, dz);
      const n = Math.max(1, Math.round(len / LAMP_GAP));
      for (let j = 0; j < n; j++) out.push([ax + (dx * j) / n + (dz / len) * off, az + (dz * j) / n - (dx / len) * off]);
    }
  }
  return out.slice(0, count);
}

/** Where the light of one candle stands before the memorial, always the same for the same candle. */
export function candlePoint(id: string): Point {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return [(((h >>> 0) % 997) / 997 - 0.5) * 32, 3.4 + (((h >>> 10) % 991) / 991) * 8];
}

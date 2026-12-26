import { haversineM, type LatLng } from "./geo";
import { EXIT_MARGIN_M, MAX_ACCURACY_M, SITE_RADIUS_M, type Fix } from "./geofence";

/** One stray fix does not end a visit: the visitor has to be out for this long. */
export const LEAVE_MS = 12_000;

/** `confirmed`: GPS has seen the visitor at the place. A page opened by its QR code or by hand starts without that, and is never left. */
export type Presence = { confirmed: boolean; outSince: number | null; left: boolean };
export const PRESENCE_START: Presence = { confirmed: false, outSince: null, left: false };

export function stepPresence(p: Presence, fix: Fix, place: LatLng, nowMs: number): Presence {
  if (p.left || fix.accuracy > MAX_ACCURACY_M) return p;
  if (haversineM(fix, place) <= SITE_RADIUS_M + EXIT_MARGIN_M) return p.confirmed && p.outSince === null ? p : { confirmed: true, outSince: null, left: false };
  if (!p.confirmed) return p;
  const outSince = p.outSince ?? nowMs;
  return { confirmed: true, outSince, left: nowMs - outSince >= LEAVE_MS };
}

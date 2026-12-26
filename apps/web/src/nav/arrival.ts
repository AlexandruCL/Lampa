import type { FenceState } from "../geo/geofence";

/** The place the geofence has entered, never the one just left (Ionut's decision, hour 7). */
export function arrivedAt(fence: FenceState, justLeft: string | undefined): string | null {
  return fence.insideId === justLeft ? null : fence.insideId;
}

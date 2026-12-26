import { useEffect, useState } from "react";
import { MAX_ACCURACY_M, type Fix } from "../geo/geofence";

export const WEAK_AFTER_MS = 15_000;

/** True when no fix good enough for the geofence has come for a while: between tall houses, or indoors. */
export function useWeakFix(position: Fix | null): boolean {
  const [weak, setWeak] = useState(false);
  const good = position !== null && position.accuracy <= MAX_ACCURACY_M;
  useEffect(() => {
    if (good) return setWeak(false);
    const timer = setTimeout(() => setWeak(true), WEAK_AFTER_MS);
    return () => clearTimeout(timer);
  }, [good]);
  return weak;
}

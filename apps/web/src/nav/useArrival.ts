import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { arrive, stopNav } from "../audio/nav";
import { track } from "../events";
import type { Fix } from "../geo/geofence";
import { PRESENCE_START, stepPresence, type Presence } from "../geo/presence";
import type { PrimerResult } from "../sensors/primer";
import { arrivedAt } from "./arrival";
import { useGeofence } from "../sensors/useGeofence";
import { findSite, type PhoneSite } from "../sites/sites";

type Input = {
  position: Fix | null;
  /** The place the visitor is taken to be at already. It does not open again until they have walked out of it. */
  fromId?: string;
  /** In the middle of something: the place waits, and opens when this turns false. */
  busy: (at: PhoneSite) => boolean;
  /** Remote visits and demos stay where they are. */
  off: boolean;
  /** The compass view is open; it lets its own sounds go. */
  compass?: boolean;
  primer: PrimerResult;
};

/** A place opens by itself when GPS sees the visitor arrive. */
export function useArrival({ position, fromId, busy, off, compass, primer }: Input) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const fence = useGeofence(position, fromId);
  const [skip, setSkip] = useState(fromId);
  if (skip !== undefined && fence.insideId !== skip) setSkip(undefined);
  const reached = arrivedAt(fence, skip);
  const at = (!off && reached !== null && findSite(reached)) || null;
  const waits = at !== null && busy(at);

  const once = useRef(false);
  const open = (site: PhoneSite) => {
    if (once.current) return;
    once.current = true;
    arrive(site.id, site.is_memorial);
    if (!compass) stopNav(); // or the next walk would stay silent
    if (!site.is_memorial) {
      track("arrived", site.id);
      navigator.vibrate?.([30, 60, 30]);
    }
    navigate(`/s/${site.id}${search}`, { state: { ...primer, arrived: true } });
  };
  useEffect(() => {
    if (at && !waits) open(at);
  }, [at?.id, waits]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    /** Arrived, but the visitor is in the middle of something. */
    waiting: waits ? at : null,
    open,
    /** Where GPS sees them now, the place just left included. */
    insideId: off ? null : fence.insideId,
    skip,
  };
}

/** Whether GPS has seen the visitor at this place, and has since seen them walk away. */
export function usePresence(place: PhoneSite, position: Fix | null): Presence {
  const [p, setP] = useState(PRESENCE_START);
  useEffect(() => {
    if (position) setP((was) => stepPresence(was, position, place, Date.now()));
  }, [position, place]);
  return p;
}

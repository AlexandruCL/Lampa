import { LAMP_TARGET, type LampsMessage } from "@lampa/shared";
import { useEffect, useMemo, useRef, useState } from "react";
import { unlockAudio } from "../audio/context";
import {
  BURST_AT_MS,
  CRACKLE_MS,
  FINALE_END_MS,
  finaleClock,
  finalePhase,
  preloadFinale,
  startFinale,
  type FinaleHandle,
} from "../audio/finale";
import { Button, Notice } from "../components";
import { siteName, t } from "../i18n/t";
import { LampCounter } from "../lamp/LampCounter";
import { LIGHT_LEAVE_MS, LightSurface } from "../lamp/LightSurface";
import { startClockOffset, useClockOffset } from "../lamp/pulse";
import type { PhoneSite } from "../sites/sites";
import styles from "./PhoneFinale.module.css";
import { receivedAt, useFinale } from "./useFinale";

const FULL: LampsMessage = { litToday: LAMP_TARGET, target: LAMP_TARGET, sites: [] };

export type FinaleShown = {
  phase: "crackle" | "silence" | "burst" | "leaving";
  /** `prefers-reduced-motion: reduce`: a fade to dark instead of the dips (DESIGN 5.6). */
  reduced: boolean;
  /** The audio context is not running at the burst: offer "Tap to hear the waltz". */
  suspended: boolean;
  /** Negative when the message came in mid-crackle, so the dips stay on the shared clock. */
  delayMs?: number;
  onBack(): void;
  onTap(): void;
};

/** DESIGN 7.12: the 1884 finale over the phone view. Nothing on a memorial site (7.11). `shown`: tests render a fixed state. */
export function PhoneFinale({ site, shown }: { site?: PhoneSite; shown?: FinaleShown }) {
  if (site?.is_memorial) return null; // no overlay, no sound, no socket
  return shown ? <FinaleOverlay site={site} {...shown} /> : <LiveFinale site={site} />;
}

type Run = { at: number; clock: (deviceNow: number) => number; reduced: boolean; delayMs: number; handle: FinaleHandle };
/** `at` and the clock it is on: the server's for the shared finale, this phone's for its own. */
type Start = { at: number; clock: (deviceNow: number) => number };

let playing: FinaleHandle | null = null;

function LiveFinale({ site }: { site?: PhoneSite }) {
  const message = useFinale();
  const offset = useClockOffset();
  const offsetRef = useRef(offset);
  offsetRef.current = offset;

  useEffect(() => {
    void startClockOffset();
    void preloadFinale();
  }, []);

  // One clock for the whole run, as startFinale plays once per `at`: an offset arriving later must not re-time the visuals.
  const start = useMemo<Start | null>(() => {
    if (!message) return null;
    const at = message.startAt;
    const got = receivedAt.get(message) ?? Date.now();
    const off = offsetRef.current;
    return { at, clock: (deviceNow) => finaleClock(off, at, deviceNow, got) };
  }, [message]);
  return start && <FinaleRun key={start.at} site={site} start={start} />;
}

/** Time for the crackle and the waltz to load after the tap. */
const OWN_LEAD_MS = 700;

/** The evening of 12 November 1884 for one visitor, whenever they ask for it. Mount it in the tap. */
export function OwnFinale({ site, onEnd }: { site?: PhoneSite; onEnd: () => void }) {
  const [start] = useState<Start>(() => ({ at: Date.now() + OWN_LEAD_MS, clock: (now) => now }));
  return <FinaleRun site={site} start={start} onEnd={onEnd} />;
}

function FinaleRun({ site, start, onEnd }: { site?: PhoneSite; start: Start; /** Of an own finale: Back ends its sound too, and it reports its end. */ onEnd?: () => void }) {
  const [run, setRun] = useState<Run | null>(null);
  const [closed, setClosed] = useState(false);
  const [, setTick] = useState(0);
  const rerender = () => setTick((n) => n + 1);
  const end = useRef(onEnd);
  end.current = onEnd;

  useEffect(() => {
    const { at, clock } = start;
    const serverNow = clock(Date.now());
    playing?.stop(); // never two waltzes at once
    const handle = (playing = startFinale(at, serverNow, { surface: "phone" }));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setRun({ at, clock, reduced, delayMs: Math.min(0, at - serverNow), handle });
    const timers = [0, CRACKLE_MS, BURST_AT_MS, FINALE_END_MS, FINALE_END_MS + LIGHT_LEAVE_MS]
      .map((ms) => at + ms - serverNow)
      .filter((d) => d > 0)
      .map((d) => setTimeout(rerender, d + 1)); // +1: a timer can fire a hair before its boundary
    const over = setTimeout(() => end.current?.(), at + FINALE_END_MS + LIGHT_LEAVE_MS - serverNow + 1);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(over);
      // Any view change stops the waltz, the Memorial included (Patrick, hour 37); Back only closes the overlay.
      handle.stop();
    };
  }, [start]);

  if (!run || closed) return null;
  const now = run.clock(Date.now());
  const { phase } = finalePhase(now, run.at);
  const leaving = phase === "done" && now < run.at + FINALE_END_MS + LIGHT_LEAVE_MS;
  if (phase === "wait" || (phase === "done" && !leaving)) return null;
  return (
    <FinaleOverlay
      site={site}
      phase={leaving ? "leaving" : (phase as FinaleShown["phase"])}
      reduced={run.reduced}
      delayMs={run.delayMs}
      suspended={phase === "burst" && run.handle.suspended}
      onBack={onEnd ?? (() => setClosed(true))} // the shared waltz plays on to its end (7.12)
      onTap={async () => {
        await unlockAudio();
        run.handle.resumeWaltz(run.clock(Date.now()));
        rerender();
      }}
    />
  );
}

/** The overlay for one phase; rendered after the view, so it covers a lit Lamp too (7.7). */
export function FinaleOverlay({ site, phase, reduced, suspended, delayMs = 0, onBack, onTap }: FinaleShown & { site?: PhoneSite }) {
  const lit = phase === "burst" || phase === "leaving";
  const veil =
    phase === "crackle" ? (reduced ? styles.fade : styles.dips) : phase === "silence" ? styles.dark : styles.unveil;
  return (
    <div role="dialog" aria-label={t("finale_label")}>
      {lit && (
        <LightSurface
          pulse={false}
          leaving={phase === "leaving"}
          exit={
            <Button variant="quiet" onClick={onBack}>
              {site ? t("back_to", { name: siteName(site) }) : t("back")}
            </Button>
          }
        >
          {suspended && (
            <Notice variant="info" icon="headphones">
              <Button variant="quiet" onClick={onTap}>
                {t("finale_tap_waltz")}
              </Button>
            </Notice>
          )}
          <p className={styles.line}>{t("finale_line")}</p>
          <LampCounter lamps={FULL} connected size="l" light />
        </LightSurface>
      )}
      {/* --bg over everything: dips, then dark, then lifted off the LightSurface over 800ms */}
      <div
        className={`${styles.veil} ${veil}`}
        style={phase === "crackle" && delayMs ? { animationDelay: `${delayMs}ms` } : undefined}
        aria-hidden="true"
      />
    </div>
  );
}

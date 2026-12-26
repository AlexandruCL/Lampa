import { useEffect, useRef, useState } from "react";
import type { LampsMessage } from "@lampa/shared";
import { playClip } from "../audio/clip";
import { clips } from "../audio/clips";
import { Button, Icon, Ring } from "../components";
import { Dock, DockHead } from "../dock/Dock";
import { Screen } from "../dock/Screen";
import { LANG, siteName, t, type Lang } from "../i18n/t";
import type { PhoneSite } from "../sites/sites";
import { FlatMap } from "../stage/FlatMap";
import { MapStage } from "../stage/MapStage";
import type { CardFace } from "../stage/table";
import { LampCounter } from "./LampCounter";
import { LIGHT_LEAVE_MS, LightSurface } from "./LightSurface";
import { LOWER_DEG, RAISE_START, type RaiseState, stepRaise } from "./lampMaths";
import { presenceLine, withoutSelf } from "./presence";
import { startClockOffset } from "./pulse";
import styles from "./Lamp.module.css";
import { lastLampSent, useLampEvents } from "./useLampEvents";
import { usePitch } from "./usePitch";

/** How often the raise gesture is stepped; also the Ring's linear fill between steps. */
const TICK_MS = 100;
/** The cards keep what stands on them. */
const NO_FACES: ReadonlyMap<string, CardFace> = new Map();

export type Surface = "off" | "on" | "leaving";

/** After `lamp.lower`, the raise path waits for the phone to come down first, so a phone still held up does not relight. */
export const rearms = (pitch: number | null) => pitch !== null && pitch < LOWER_DEG;

type Props = {
  site: PhoneSite;
  demo: boolean;
  lamps: LampsMessage | null;
  connected: boolean;
  motion: "granted" | "denied" | "unavailable";
  onBack: () => void;
};

/** Raise a lamp (DESIGN 7.7). */
export function Lamp({ site, demo, lamps, connected, motion, onBack }: Props) {
  const { pitch, available } = usePitch();
  const canRaise = motion === "granted" && available;
  const [surface, setSurface] = useState<Surface>("off");
  // raise: pitch drives the lamp; tap: lit by a tap, pitch cannot lower it; wait: lowered by the button, see `rearms`
  const [mode, setMode] = useState<"raise" | "tap" | "wait">("raise");
  const [litByTap, setLitByTap] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lowered, setLowered] = useState(false);
  const pitchRef = useRef(pitch);
  const raise = useRef<RaiseState>(RAISE_START);

  useLampEvents(site.id, surface === "on");
  useEffect(() => void startClockOffset(), []); // first Lamp open measures the offset for the page

  useEffect(() => {
    pitchRef.current = pitch;
  }, [pitch]);

  const light = (inTap: boolean) => {
    setSurface("on");
    setLowered(false);
    setLitByTap(inTap);
    // inTap only from a tap: playClip then resumes the context, which must stay inside a tap.
    if (clips.project.crackle) void playClip(clips.project.crackle, inTap);
    navigator.vibrate?.([20]);
  };
  const lower = () => {
    raise.current = RAISE_START;
    setSurface("leaving");
    setLowered(true);
  };

  // Stepped on a timer, not on pitch changes: a steady reading must still complete the hold.
  useEffect(() => {
    if (!canRaise || mode === "tap") return;
    const id = setInterval(() => {
      if (mode === "wait") {
        if (rearms(pitchRef.current)) setMode("raise");
        return;
      }
      const was = raise.current.phase;
      const next = stepRaise(raise.current, pitchRef.current, Date.now());
      raise.current = next.state;
      setProgress(next.state.phase === "down" ? next.progress : 0);
      if (next.state.phase !== was) {
        if (next.state.phase === "lit") light(false);
        else lower();
      }
    }, TICK_MS);
    return () => clearInterval(id);
  }, [canRaise, mode]);

  useEffect(() => {
    if (surface !== "leaving") return;
    const timer = setTimeout(() => setSurface("off"), LIGHT_LEAVE_MS);
    return () => clearTimeout(timer);
  }, [surface]);

  const counted = connected ? (lamps?.sites.find((s) => s.siteId === site.id)?.lightingNow ?? null) : null;
  const here = surface === "off" ? withoutSelf(counted, Date.now() - (lastLampSent.get(site.id) ?? -Infinity)) : counted;

  return (
    <LampView
      site={site}
      demo={demo}
      lamps={lamps}
      connected={connected}
      canRaise={canRaise}
      progress={progress}
      surface={surface}
      lowered={lowered}
      hint={!litByTap}
      presence={presenceLine(here, surface !== "off", siteName(site), LANG)}
      onLight={() => {
        setMode("tap");
        light(true);
      }}
      onLower={() => {
        setMode("wait");
        lower();
      }}
      onBack={onBack}
    />
  );
}

type ViewProps = {
  site: PhoneSite;
  demo: boolean;
  lamps: LampsMessage | null;
  connected: boolean;
  canRaise: boolean;
  progress: number;
  surface: Surface;
  lowered: boolean;
  /** `lamp.hint` on the lit surface: raise-lit only, a tap-lit lamp ignores the phone's angle. */
  hint: boolean;
  presence: string | null;
  lang?: Lang;
  onLight: () => void;
  onLower: () => void;
  onBack: () => void;
};

/** The Lamp screen for given state, without sensors or timers. */
export function LampView({ site, demo, lamps, connected, canRaise, progress, surface, lowered, hint, presence, lang = LANG, onLight, onLower, onBack }: ViewProps) {
  const name = siteName(site, lang);
  const counter = (light: boolean) => <LampCounter lamps={lamps} connected={connected} size="l" light={light} presence={presence} lang={lang} />;
  return (
    <>
      <Screen demo={demo} stage={<MapStage at={null} faces={NO_FACES} lamps={lamps?.litToday ?? 0} fallback={<FlatMap />} />}>
        <Dock label={name} inert={surface !== "off"}>
          <DockHead name={canRaise ? t("lamp.raise", {}, lang) : t("lamp.no_motion", {}, lang)} />
          {/* Only on the raise path: `lamp.lowered` means nothing to a phone that cannot tell. */}
          {canRaise && lowered && (
            <p className={styles.line} role="status">
              {t("lamp.lowered", {}, lang)}
            </p>
          )}
          <div className={styles.now}>
            {canRaise && (
              <span className={styles.ring}>
                <Ring size={160} progress={progress} filling={progress > 0} holdMs={TICK_MS} label={t("lamp.ring", {}, lang)} />
                <Icon name="lamp" size={48} />
              </span>
            )}
            {counter(false)}
          </div>
          <div className={styles.actions}>
            <Button variant={canRaise ? "secondary" : "primary"} size="l" block onClick={onLight}>
              {t(canRaise ? "lamp.light_without_raising" : "lamp.light", {}, lang)}
            </Button>
            <Button variant="quiet" block onClick={onBack}>
              {t("back_to", { name }, lang)}
            </Button>
          </div>
        </Dock>
      </Screen>
      {surface !== "off" && (
        <LightSurface
          leaving={surface === "leaving"}
          exit={
            <Button variant="quiet" onClick={onLower}>
              {t("lamp.lower", {}, lang)}
            </Button>
          }
        >
          <p className={styles.litTitle}>{t("lamp.lit", {}, lang)}</p>
          {counter(true)}
          {hint && <p className={styles.hint}>{t("lamp.hint", {}, lang)}</p>}
        </LightSurface>
      )}
    </>
  );
}

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { KeepMyColours } from "../auth/KeepMyColours";
import { Button, Notice, Ring } from "../components";
import { HOLD_MS, ROTATION_MAX_DPS, initialHold, isHolding, stepHold } from "../colour/hold";
import { colourName } from "../colour/names";
import { Dock } from "../dock/Dock";
import { Bar } from "../dock/Screen";
import { LANG, siteName, t } from "../i18n/t";
import { GALLERY_ID, createPaneSender, sendPane, toPaneIn, type PaneStatus } from "../colour/panes";
import type { Reading } from "../colour/reading";
import type { CameraResult } from "../sensors/camera";
import { useLensReading } from "../sensors/useLensReading";
import { useRearCamera } from "../sensors/useRearCamera";
import { useRotationRate } from "../sensors/useRotationRate";
import { isBridge, type PhoneSite } from "../sites/sites";
import { useFree } from "../stage/useFree";
import { YearPicker } from "../stage/YearPicker";
import styles from "./ColourLens.module.css";
import { OldPhoto, type Picked } from "./OldPhoto";
import { nextEmptySlot, type WindowPanes } from "./panes";
import { firstPhoto, stagePhotos, yearLabels } from "./photos";
import { RoseWindow, slotCentre } from "./RoseWindow";

export const PRIVACY_LINE_MS = 5000;
export const CONNECTION_NOTICE_MS = 3000;
const FLARE_MS = 3400;
const FLARE_REDUCED_MS = 600;
// Remembers the privacy line for this page load; no storage.
let privacyShown = false;

/** The same as --lens in the styles. */
const lensSize = () => Math.min(0.72 * window.innerWidth, 300, 0.4 * window.innerHeight);

type Props = {
  site: PhoneSite;
  remote: boolean;
  demo: boolean;
  camera: Promise<CameraResult>;
  onBack: () => void;
  onReading?: (reading: Reading) => void;
  onCaught?: (reading: Reading) => void;
  onComplete?: () => void;
  onSayWhy?: () => void;
  panes: WindowPanes;
  addPane: (pane: { windowId: string; slot: number; hex: string }) => void;
};

/** DESIGN.md 6.11 and 7.5: holding, caught, sending. The camera comes first; without one the old photograph of the place gives the colour. The lens plays no sound. */
export function ColourLens({ site, remote, demo, camera, onBack, onReading, onCaught, onComplete, onSayWhy, panes, addPane }: Props) {
  const eye = useRearCamera(camera);
  const free = useFree();
  const [ring, setRing] = useState(() => lensSize() + 20);
  const [privacy, setPrivacy] = useState(false);
  const rotation = useRotationRate();
  const [hold, setHold] = useState(initialHold);
  const [everHeld, setEverHeld] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [caught, setCaught] = useState<Reading | null>(null);
  const [landed, setLanded] = useState(false);
  const [flight, setFlight] = useState<CSSProperties>({});
  const [status, setStatus] = useState<PaneStatus | null>(null);
  const [offlineShown, setOfflineShown] = useState(false);
  const [flare, setFlare] = useState(false);
  const lensRef = useRef<HTMLDivElement>(null);
  const miniRef = useRef<HTMLDivElement>(null);
  const sender = useRef<ReturnType<typeof createPaneSender> | null>(null);
  const name = siteName(site);
  const where = remote ? t("lens.gallery") : name;

  useEffect(() => {
    const onResize = () => setRing(lensSize() + 20);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const inReading = eye.state === "live";
  const failed = eye.state === "denied" || eye.state === "unavailable";
  const photos = stagePhotos(site.id, isBridge(site));
  const [photo, setPhoto] = useState(() => firstPhoto(site.id));
  const [picked, setPicked] = useState<Picked | null>(null);
  const old = failed ? photos[photo] : undefined;
  const room = useFree(photos.length > 1);
  const reading = useLensReading(eye.video, inReading && !caught);
  useEffect(() => {
    if (!reading || caught) return;
    onReading?.(reading);
    const rate = rotation.current;
    setSpinning(rate !== null && rate > ROTATION_MAX_DPS);
    const next = stepHold(hold, { reading, rotation: rate, at: performance.now() });
    setHold(next);
    if (next.startedAt !== null) setEverHeld(true);
    if (next.caught) take(next.first ?? reading); // the hold's first reading is the caught colour
  }, [reading]); // eslint-disable-line react-hooks/exhaustive-deps

  // caught once: freeze the colour and send it
  const take = (colour: Reading) => {
    setCaught(colour);
    // the flight aims at the slot the server is most likely to give
    const lens = lensRef.current?.getBoundingClientRect();
    const mini = miniRef.current?.firstElementChild?.getBoundingClientRect();
    if (lens && mini) {
      const slot = slotCentre(nextEmptySlot(panes) ?? 0);
      const k = mini.width / slot.unit;
      setFlight({
        "--fx": `${mini.left + mini.width / 2 + slot.x * k - (lens.left + lens.width / 2)}px`,
        "--fy": `${mini.top + mini.height / 2 + slot.y * k - (lens.top + lens.height / 2)}px`,
      } as CSSProperties);
    }
    navigator.vibrate?.([40]);
    onCaught?.(colour);
    sender.current ??= createPaneSender({ send: sendPane, onStatus: setStatus });
    sender.current.submit(toPaneIn(colour, remote ? GALLERY_ID : site.id, new Date()));
  };

  useEffect(() => () => sender.current?.stop(), []);

  // the server's slot wins over the predicted one
  useEffect(() => {
    if (status?.state !== "sent" || !caught) return;
    const { windowId, slot, completed } = status.accepted;
    addPane({ windowId, slot, hex: caught.hex });
    if (!completed) return;
    navigator.vibrate?.([40, 60, 40]);
    onComplete?.();
    setFlare(true);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = setTimeout(() => setFlare(false), reduced ? FLARE_REDUCED_MS : FLARE_MS);
    return () => clearTimeout(t);
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  // the sender repeats `waiting` with a new object every retry, so key on the boolean
  const waitingOffline = status?.state === "waiting" && status.offline;
  useEffect(() => {
    setOfflineShown(false);
    if (!waitingOffline) return;
    const t = setTimeout(() => setOfflineShown(true), CONNECTION_NOTICE_MS);
    return () => clearTimeout(t);
  }, [waitingOffline]);

  useEffect(() => {
    if (!inReading || privacyShown) return;
    privacyShown = true;
    setPrivacy(true);
    const t = setTimeout(() => setPrivacy(false), PRIVACY_LINE_MS);
    return () => clearTimeout(t);
  }, [inReading]);

  const retry = () => {
    setHold(initialHold); // a hold from before the camera stopped must not carry over
    setEverHeld(false);
    setSpinning(false);
    setPicked(null);
    eye.retry();
  };
  const shown = caught ?? (old ? (picked?.reading ?? null) : reading);
  // once caught, the caught view stays whether or not the camera is live
  const showCaught = inReading || !!caught;
  const point = old && picked ? { left: picked.x - free.left, top: picked.y } : undefined;

  return (
    <div className={styles.view}>
      {/* beside a dock at the left, the camera and its lens keep the rest of the screen */}
      <div className={styles.scene} style={{ left: free.left }}>
        {eye.on && <video {...eye.props} className={styles.camera} />}
        {!old && <div className={styles.scrim} />}
        {old && (
          <OldPhoto
            key={old.url}
            photo={old}
            room={{ left: room.left - free.left, right: free.right, top: room.top, bottom: room.bottom }}
            done={!!caught}
            onPick={(p) => {
              setPicked(p);
              onReading?.(p.reading);
            }}
          />
        )}
        {(!old || point) && (
          <div
            ref={lensRef}
            className={`${styles.lens} ${old ? styles.spot : inReading || caught ? "" : styles.empty} ${status?.state === "rate_limited" ? styles.limited : ""}`}
            style={point}
          >
            {shown && !landed && (showCaught || old) && (
              <div
                className={`${styles.disk} ${caught ? styles.caught : ""}`}
                style={{ backgroundColor: shown.hex, ...flight }}
                onAnimationEnd={(e) => {
                  if (/flight|fade/.test(e.animationName)) setLanded(true);
                }}
              />
            )}
            {!showCaught && !failed && eye.state !== "stopped" && <span className={styles.spinner} aria-hidden="true" />}
            {!old && showCaught && !landed && status?.state !== "rate_limited" && (
              <div className={styles.ring}>
                {caught ? (
                  <Ring progress={1} size={ring} label={t("lens.caught_label")} />
                ) : isHolding(hold) ? (
                  <Ring filling holdMs={HOLD_MS} progress={1} size={ring} label={t("lens.hold")} />
                ) : (
                  <Ring progress={0} size={ring} label={t("lens.hold")} />
                )}
              </div>
            )}
          </div>
        )}
      </div>
      <Bar demo={demo} />
      <div className={styles.top} ref={miniRef}>
        <RoseWindow name={where} size="s" filled={panes.filled} flare={flare} />
      </div>
      {old && !caught && (
        <YearPicker
          labels={yearLabels(photos)}
          value={photo}
          onPick={(i) => {
            setPicked(null);
            setPhoto(i);
          }}
        />
      )}
      <div className={styles.sr} role="status">
        {status?.state === "sent" && t("lens.sr_caught", { count: status.accepted.count, where })}
      </div>
      <Dock label={t("site.catch")}>
        <div className={styles.says}>
          {caught ? (
            <CaughtLines status={status} where={where} remote={remote} offlineShown={offlineShown} />
          ) : (
            <p className={failed ? styles.note : styles.line}>
              {inReading
                ? t(everHeld && !spinning ? "lens.hold" : "lens.point")
                : eye.state === "stopped"
                  ? t("lens.stopped")
                  : eye.state === "starting"
                    ? t("lens.starting")
                    : old
                      ? t(eye.state === "denied" ? "lens.old_denied" : "lens.old_unavailable")
                      : t(eye.state === "denied" ? "lens.denied" : "lens.unavailable")}
            </p>
          )}
          {shown && (
            <span className={`${styles.reading} ${caught ? styles.readingCaught : ""}`}>
              <span className={styles.swatch} style={{ backgroundColor: shown.hex }} />
              {colourName(shown.bin, LANG)}
            </span>
          )}
          {!caught && inReading && privacy && <p className={styles.note}>{t("lens.privacy")}</p>}
        </div>
        <div className={styles.actions}>
          {old && !caught && (
            <Button variant="primary" size="l" block disabled={!picked} onClick={() => picked && take(picked.reading)}>
              {t("lens.catch")}
            </Button>
          )}
          {!caught && (eye.state === "denied" || eye.state === "stopped") && (
            <Button variant={old ? "secondary" : "primary"} size="l" block onClick={retry}>
              {t(old ? "lens.camera_again" : "try_again")}
            </Button>
          )}
          {onSayWhy && status?.state === "sent" && (
            <Button variant="secondary" size="l" block onClick={onSayWhy}>
              {t("lens.say_why")}
            </Button>
          )}
          {status?.state === "sent" && <KeepMyColours />}
          <Button variant={caught ? "primary" : old || eye.state === "denied" ? "quiet" : "secondary"} size={caught || !(old || eye.state === "denied") ? "l" : undefined} block onClick={onBack}>
            {t("back_to", { name })}
          </Button>
        </div>
      </Dock>
    </div>
  );
}

function CaughtLines({ status, where, remote, offlineShown }: { status: PaneStatus | null; where: string; remote: boolean; offlineShown: boolean }) {
  switch (status?.state) {
    case "sending":
      return <p className={styles.line}>{t("lens.sending")}</p>;
    case "sent":
      return (
        <p className={styles.line}>
          {status.accepted.completed
            ? t("lens.completed")
            : remote
              ? t("lens.in_gallery")
              : t("lens.in_window", { where, count: status.accepted.count })}
        </p>
      );
    case "waiting":
      return status.offline ? (
        <>
          <p className={styles.line}>{t("lens.saved")}</p>
          {offlineShown && (
            <Notice variant="connection">{t("lens.offline")}</Notice>
          )}
        </>
      ) : (
        <Notice variant="error">{t("lens.not_sent")}</Notice>
      );
    case "rate_limited":
      return <p className={styles.line}>{t("lens.rate_limited")}</p>;
    default:
      return null;
  }
}

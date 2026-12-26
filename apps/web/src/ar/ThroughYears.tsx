import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Button } from "../components";
import { Dock, DockControls, DockHead, SideButton } from "../dock/Dock";
import { Bar } from "../dock/Screen";
import { LANG, siteName, t } from "../i18n/t";
import { firstPhoto, stagePhotos, streetPart, yearLabels } from "../phone/photos";
import type { CameraResult } from "../sensors/camera";
import { useRearCamera } from "../sensors/useRearCamera";
import type { PhoneSite } from "../sites/sites";
import { useFree } from "../stage/useFree";
import { YearPicker } from "../stage/YearPicker";
import { focalOf, hold, seen, type Anchor, type Spot } from "./anchor";
import styles from "./ThroughYears.module.css";
import { usePose } from "./usePose";

const SIZE_STEP = 1.15;
const SIZE_MIN = 0.5;
const SIZE_MAX = 3;
/** Each frame goes this share of the way: the sensors tremble, the photograph does not. */
const FOLLOW = 0.3;

const pageAngle = () => window.screen.orientation?.angle ?? 0;

type Props = { site: PhoneSite; demo: boolean; camera: Promise<CameraResult>; onBack: () => void };

/**
 * The street through the years: old photographs of the place over the live camera, and as the last year the camera alone.
 * The visitor points the phone, puts the photograph on its spot, and it stays there while the phone turns. Nothing is recorded or sent.
 */
export function ThroughYears({ site, demo, camera, onBack }: Props) {
  const name = siteName(site);
  const eye = useRearCamera(camera);
  const { pose, moves } = usePose();
  const [photos] = useState(() => stagePhotos(site.id));
  const [year, setYear] = useState(() => firstPhoto(site.id));
  const [size, setSize] = useState(1);
  const [placed, setPlaced] = useState(false);
  const anchor = useRef<Anchor | null>(null);
  const plane = useRef<HTMLDivElement>(null);
  const free = useFree(true);
  const photo = photos[year]; // none for today
  const looking = eye.state === "live" || eye.state === "starting";

  /** The middle of the free part of the screen, from the middle of the camera's picture. */
  const middle = useCallback(
    (): Spot => ({ x: (free.left - free.right) / 2, y: (free.top - free.bottom) / 2 }),
    [free.left, free.right, free.top, free.bottom],
  );
  const { video } = eye;
  const focal = useCallback(
    () => focalOf({ width: window.innerWidth, height: window.innerHeight }, video ? { width: video.videoWidth, height: video.videoHeight } : undefined),
    [video],
  );

  // moved through a ref: 60 times a second is too often for a render
  useEffect(() => {
    const el = plane.current;
    if (!el) return;
    let frame = 0;
    let now: { x: number; y: number; roll: number } = { ...middle(), roll: 0 };
    const show = () => {
      el.style.transform = `translate(-50%, -50%) translate(${now.x.toFixed(1)}px, ${now.y.toFixed(1)}px) rotate(${now.roll.toFixed(2)}deg)`;
    };
    show();
    el.style.visibility = "";
    if (!placed) return;
    const step = () => {
      frame = requestAnimationFrame(step);
      if (!anchor.current || !pose.current) return;
      const to = seen(anchor.current, pose.current, focal(), pageAngle());
      const away = !to || Math.hypot(to.x, to.y) > 3 * Math.max(window.innerWidth, window.innerHeight);
      el.style.visibility = away ? "hidden" : "";
      if (away) return;
      now = { x: now.x + (to.x - now.x) * FOLLOW, y: now.y + (to.y - now.y) * FOLLOW, roll: now.roll + (to.roll - now.roll) * FOLLOW };
      show();
    };
    step();
    return () => cancelAnimationFrame(frame);
  }, [placed, middle, focal, pose]);

  const put = () => {
    anchor.current = pose.current && hold(pose.current, middle(), focal(), pageAngle());
    setPlaced(true);
  };
  const scale = (by: number) => setSize((s) => Math.min(SIZE_MAX, Math.max(SIZE_MIN, s * by)));

  const line = photo
    ? eye.state === "denied"
      ? t("ar.denied")
      : eye.state === "unavailable"
        ? t("ar.no_camera")
        : eye.state === "stopped"
          ? t("lens.stopped")
          : placed
            ? t(moves ? "ar.placed" : "ar.placed_still")
            : t("ar.line_up")
    : t(eye.state === "live" ? "ar.today_line" : "ar.today_none");

  return (
    <div className={styles.view}>
      {eye.on && <video {...eye.props} className={styles.camera} />}
      <div ref={plane} className={styles.plane}>
        {photos.map((p, i) => {
          const { ratio, ...part } = streetPart(p);
          return (
            <div
              key={p.url}
              className={`${styles.photo} ${i !== year ? styles.gone : looking && !placed ? styles.thin : ""}`}
              style={{ "--ratio": ratio, "--size": size } as CSSProperties}
            >
              <img src={p.url} alt={i === year ? p.caption[LANG] : ""} style={part} />
            </div>
          );
        })}
      </div>
      <Bar demo={demo} />
      <YearPicker labels={[...yearLabels(photos), t("ar.today")]} value={year} onPick={setYear} />
      <Dock label={t("site.ar")}>
        <DockHead name={photo ? photo.year : t("ar.today")} />
        <div className={styles.says} aria-live="polite">
          <p className={styles.caption}>{photo ? photo.caption[LANG] : name}</p>
          <p className={styles.line}>{line}</p>
        </div>
        {eye.state === "denied" || eye.state === "stopped" ? (
          <div className={styles.actions}>
            <Button variant="primary" size="l" block onClick={eye.retry}>
              {t("lens.camera_again")}
            </Button>
          </div>
        ) : (
          looking && (
            // the last year keeps their room, so that the years stay under the thumb
            <div className={photo ? undefined : styles.rest}>
              <DockControls
                left={<SideButton icon="minus" label={t("ar.smaller")} onClick={() => scale(1 / SIZE_STEP)} />}
                right={<SideButton icon="plus" label={t("ar.larger")} onClick={() => scale(SIZE_STEP)} />}
              >
                <span className={styles.put}>
                  <Button variant={placed ? "secondary" : "primary"} size="l" block onClick={placed ? () => setPlaced(false) : put}>
                    {t(placed ? "ar.again" : "ar.put")}
                  </Button>
                </span>
              </DockControls>
            </div>
          )
        )}
        <div className={styles.actions}>
          <Button variant="quiet" block onClick={onBack}>
            {t("back_to", { name })}
          </Button>
        </div>
        <p className={styles.credit}>{photo?.credit ?? "\u00a0"}</p>
      </Dock>
    </div>
  );
}

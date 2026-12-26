import { LAMP_TARGET, type LampsMessage } from "@lampa/shared";
import { Icon } from "../components";
import { LANG, t, type Lang } from "../i18n/t";
import styles from "./LampCall.module.css";
import { lastLampSent } from "./useLampEvents";

/** light: the invitation; now: said again, with a flicker, once the visitor has heard the place; again: they have lit one. */
export type LampMood = "light" | "now" | "again";

/** What the call says at `siteId`: `heard` is true after an answer or a talk. */
export const lampMood = (heard: boolean, siteId?: string): LampMood =>
  (siteId === undefined ? lastLampSent.size > 0 : lastLampSent.has(siteId)) ? "again" : heard ? "now" : "light";

type Props = { lamps: LampsMessage | null; mood: LampMood; onClick: () => void; lang?: Lang };

/** The story of LAMPA as a button: the 731 lamps of 1884, lit again. Second only to talking, wherever the visitor is. */
export function LampCall({ lamps, mood, onClick, lang = LANG }: Props) {
  const lit = Math.min(1, (lamps?.litToday ?? 0) / LAMP_TARGET);
  return (
    <button type="button" className={`${styles.call} ${mood === "light" ? "" : styles[mood]}`} onClick={onClick}>
      <span className={styles.lamp} aria-hidden="true">
        <Icon name="lamp" size={26} />
      </span>
      <span className={styles.words}>
        <span className={styles.title}>{t(`lamp_call.${mood}`, {}, lang)}</span>
        <span className={styles.count}>
          {lamps ? t("lamp_call.count", { n: lamps.litToday, target: LAMP_TARGET }, lang) : t("lamp_call.waiting", { target: LAMP_TARGET }, lang)}
        </span>
      </span>
      <Icon name="next" />
      <span className={styles.bar} aria-hidden="true">
        <span style={{ transform: `scaleX(${lit})` }} />
      </span>
    </button>
  );
}

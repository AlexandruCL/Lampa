import { LAMP_TARGET, type LampsMessage } from "@lampa/shared";
import { Icon } from "../components";
import { LANG, t } from "../i18n/t";
import { counterSpoken } from "./LampCounter";
import styles from "./LampPill.module.css";

/** Tonight's lamps out of 731, small, at the end of the bar. With `onClick` it opens more about them. */
export function LampPill({ lamps, connected, onClick }: { lamps: LampsMessage | null; connected: boolean; onClick?: () => void }) {
  if (!lamps) return null;
  const spoken = counterSpoken(lamps.litToday, LAMP_TARGET, !connected, LANG);
  const body = (
    <>
      <Icon name="lamp" size={20} />
      <span aria-hidden="true">
        {lamps.litToday}
        <span className={styles.of}> / {LAMP_TARGET}</span>
      </span>
      {!connected && <span className={styles.old} aria-hidden="true">{t("lamp_counter.last_known")}</span>}
    </>
  );
  return onClick ? (
    <button type="button" className={styles.pill} aria-label={spoken} onClick={onClick}>
      {body}
    </button>
  ) : (
    <span className={styles.pill} role="img" aria-label={spoken}>
      {body}
    </span>
  );
}

import { KeepMyColours } from "../auth/KeepMyColours";
import { Button } from "../components";
import { siteName, t } from "../i18n/t";
import type { PhoneSite } from "../sites/sites";
import { GlowMark } from "./GlowMark";
import { RoseWindow } from "./RoseWindow";
import { Sheet } from "./Sheet";
import styles from "./WindowSheet.module.css";

type Props = {
  site: PhoneSite;
  filled: (string | null)[];
  glow: number | null;
  connected: boolean;
  onCatch?: () => void;
  onClose: () => void;
};

/** The glass of one place, large: its panes, how awake it is, and the way to keep the colours. */
export function WindowSheet({ site, filled, glow, connected, onCatch, onClose }: Props) {
  const name = siteName(site);
  return (
    <Sheet title={t("window.title", { name })} onClose={onClose}>
      <p className={styles.lead}>{t("window.lead")}</p>
      <div className={styles.glass}>
        <RoseWindow name={name} size="l" filled={filled} glow={glow !== null && glow >= 0.15 ? glow : undefined} />
        <p className={styles.count}>{t("window.count", { count: filled.filter(Boolean).length })}</p>
        <GlowMark siteName={name} glow={glow} connected={connected} />
      </div>
      <div className={styles.actions}>
        {onCatch && (
          <Button variant="primary" size="l" block onClick={onCatch}>
            {t("site.catch")}
          </Button>
        )}
        <KeepMyColours />
      </div>
    </Sheet>
  );
}

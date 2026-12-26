import { KeepMyColours } from "../auth/KeepMyColours";
import { Button } from "../components";
import { siteName, t } from "../i18n/t";
import type { PhoneSite } from "../sites/sites";
import { Sheet } from "./Sheet";
import { WindowGlass } from "./WindowGlass";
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
      <WindowGlass name={name} filled={filled} glow={glow} connected={connected} />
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

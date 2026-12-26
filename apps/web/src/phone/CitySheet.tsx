import { KeepMyColours } from "../auth/KeepMyColours";
import { Button } from "../components";
import { t } from "../i18n/t";
import { Sheet } from "./Sheet";
import { WindowGlass } from "./WindowGlass";
import styles from "./WindowSheet.module.css";
import type { City } from "./useCity";

/** The window of the city: one glass made of the colours of every place. */
export function CitySheet({ city, onWalk, onClose }: { city: City; onWalk: () => void; onClose: () => void }) {
  return (
    <Sheet title={t("city.window_title")} onClose={onClose}>
      <p className={styles.lead}>{t("city.window_lead")}</p>
      <WindowGlass name="Timișoara" filled={city.filled} glow={city.mean} connected={city.connected} />
      <div className={styles.actions}>
        <Button variant="primary" size="l" block onClick={onWalk}>
          {t("city.walk")}
        </Button>
        <KeepMyColours />
      </div>
    </Sheet>
  );
}

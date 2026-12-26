import type { LampsMessage } from "@lampa/shared";
import { Button } from "../components";
import { t } from "../i18n/t";
import { Sheet } from "../phone/Sheet";
import { LampCounter } from "./LampCounter";
import { LampField } from "./LampField";
import styles from "./LampsSheet.module.css";

type Props = {
  lamps: LampsMessage | null;
  connected: boolean;
  /** Where the visitor can light one, by name: here, or at the next place. Left out on a remote visit. */
  go?: { label: string; onGo: () => void };
  /** Plays the evening of 12 November 1884 on this phone. */
  onMoment: () => void;
  onClose: () => void;
};

/** The story LAMPA is about: 731 lamps in 1884, and the ones lit again today. */
export function LampsSheet({ lamps, connected, go, onMoment, onClose }: Props) {
  return (
    <Sheet title={t("lamps.title")} onClose={onClose}>
      <p className={styles.story}>{t("lamps.story")}</p>
      <div className={styles.count}>
        <LampCounter lamps={lamps} connected={connected} size="l" />
      </div>
      <LampField lit={lamps?.litToday ?? 0} />
      <div className={styles.actions}>
        {go && (
          <Button variant="primary" size="l" block onClick={go.onGo}>
            {go.label}
          </Button>
        )}
        <Button variant="secondary" size="l" block icon="play" onClick={onMoment}>
          {t("lamps.moment")}
        </Button>
      </div>
    </Sheet>
  );
}

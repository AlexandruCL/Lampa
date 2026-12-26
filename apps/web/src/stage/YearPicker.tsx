import { t } from "../i18n/t";
import { useFree } from "./useFree";
import styles from "./YearPicker.module.css";

/** The years of the photographs of a place, over the stage. A radio group: one of them stands on the card. */
export function YearPicker({ labels, value, onPick }: { labels: readonly string[]; value: number; onPick: (i: number) => void }) {
  const free = useFree();
  if (labels.length < 2) return null;
  return (
    <div className={styles.row} style={{ left: free.left, right: free.right, bottom: free.bottom + 10 }}>
      <div className={styles.years} role="radiogroup" aria-label={t("photos.years")}>
        {labels.map((label, i) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={i === value}
            tabIndex={i === value ? 0 : -1}
            className={styles.year}
            onClick={() => onPick(i)}
            onKeyDown={(e) => {
              const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
              if (!step) return;
              e.preventDefault();
              const next = (i + step + labels.length) % labels.length;
              onPick(next);
              (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

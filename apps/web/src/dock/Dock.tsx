import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button, Icon, type IconName } from "../components";
import { t } from "../i18n/t";
import styles from "./Dock.module.css";
import { setDockRect } from "./dockRect";

/** The dock: what a place says and everything that can be done there, always at the thumb. */
export function Dock({ children, tall, label, inert }: { children: ReactNode; /** Up to the bar, for a view with more to show. */ tall?: boolean; label?: string; /** Under a light that covers the screen. */ inert?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const key = {};
    const measure = () => {
      const { left, top, width, height } = el.getBoundingClientRect();
      setDockRect(key, { left, top, width, height });
    };
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      seen.disconnect();
      window.removeEventListener("resize", measure);
      setDockRect(key, null);
    };
  }, []);
  return (
    <main ref={ref} className={`${styles.dock} ${tall ? styles.tall : ""}`} aria-label={label} inert={inert}>
      {children}
    </main>
  );
}

/** The name of the place, between the places before and after it. */
export function DockHead({ name, onPrev, onNext, prevLabel, nextLabel }: { name: string; onPrev?: () => void; onNext?: () => void; prevLabel?: string; nextLabel?: string }) {
  if (!onPrev && !onNext) return <h1 className={`${styles.name} ${styles.alone}`}>{name}</h1>;
  return (
    <div className={styles.head}>
      {onPrev ? <Button variant="icon" icon="back" aria-label={prevLabel ?? t("back")} onClick={onPrev} /> : <span className={styles.edge} />}
      <h1 className={styles.name}>{name}</h1>
      {onNext ? <Button variant="icon" icon="next" aria-label={nextLabel ?? t("next_site")} onClick={onNext} /> : <span className={styles.edge} />}
    </div>
  );
}

/** A notice above the name of the place. */
export const DockNote = ({ children }: { children: ReactNode }) => <div className={styles.note}>{children}</div>;

/** What was asked and answered, or the line of the moment. */
export function DockLog({ you, children, quiet, live }: { you?: string | null; children: ReactNode; quiet?: boolean; /** Said to a screen reader when it changes. An answer is not: its voice is already heard. */ live?: boolean }) {
  return (
    <div className={styles.log} aria-live={live ? "polite" : undefined}>
      {you && <p className={styles.you}>{you}</p>}
      <p className={quiet ? styles.quiet : undefined}>{children}</p>
    </div>
  );
}

/** The lamp in the middle, one named action at each side of it. */
export function DockControls({ left, children, right }: { left?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <div className={`${styles.controls} ${left || right ? "" : styles.alone}`}>
      {left || <span />}
      {children}
      {right || <span />}
    </div>
  );
}

export function SideButton({ icon, label, onClick, expanded }: { icon: IconName; label: string; onClick: () => void; expanded?: boolean }) {
  return (
    <button type="button" className={styles.side} aria-expanded={expanded} onClick={onClick}>
      <Icon name={icon} size={26} />
      <span>{label}</span>
    </button>
  );
}

export type TrayItem = { id: string; icon: IconName; label: string; onPress: () => void };

/** Three buttons in a row, or four when that saves a row (4, 7 or 8 of them); up to three share one row. */
export const trayColumns = (n: number): number => (n <= 3 ? Math.max(1, n) : n === 4 || n === 7 || n === 8 ? 4 : 3);

/** Everything else a place offers, always as named buttons in the same spot. */
export function DockTray({ items }: { items: TrayItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className={styles.tray} role="group" aria-label={t("dock.more")} style={{ gridTemplateColumns: `repeat(${trayColumns(items.length)}, minmax(0, 1fr))` }}>
      {items.map((i) => (
        <button key={i.id} type="button" className={styles.item} onClick={i.onPress}>
          <Icon name={i.icon} />
          <span>{i.label}</span>
        </button>
      ))}
    </div>
  );
}

/** The questions on show: `from` and the one after it, in a circle. */
export const shownQuestions = <Q,>(questions: readonly Q[], from: number): Q[] =>
  questions.length < 2 ? [...questions] : [questions[from % questions.length]!, questions[(from + 1) % questions.length]!];

/** Questions to tap: one on a phone, two where there is room. The arrow brings the next, so nothing has to be swiped. */
export function DockQuestions({ questions, playing, onTap }: { questions: readonly { id: string; q: string }[]; playing: string | null; onTap: (id: string) => void }) {
  const [from, setFrom] = useState(0);
  if (questions.length === 0) return null;
  return (
    <div className={styles.questions} role="group" aria-label={t("dock.questions")}>
      <div className={styles.asked}>
        {shownQuestions(questions, from).map((q) => (
          <button key={q.id} type="button" className={styles.question} aria-pressed={playing === q.id} onClick={() => onTap(q.id)}>
            <Icon name={playing === q.id ? "pause" : "play"} size={20} />
            <span>{q.q}</span>
          </button>
        ))}
      </div>
      {questions.length > 1 && <Button variant="icon" icon="next" aria-label={t("dock.next_question")} onClick={() => setFrom((n) => n + 1)} />}
    </div>
  );
}

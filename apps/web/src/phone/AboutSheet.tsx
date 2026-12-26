import { useCallback, useEffect, useState } from "react";
import { Button } from "../components";
import { siteName, t } from "../i18n/t";
import type { PhoneSite } from "../sites/sites";
import styles from "./AboutSheet.module.css";
import { fetchFacts, type Fact } from "./facts";
import { PhotoStrip } from "./PhotoStrip";
import { Sheet } from "./Sheet";

/** The photographs of a place with their sources, and the sourced facts its voice speaks from. */
export function AboutSheet({ site, onClose }: { site: PhoneSite; onClose: () => void }) {
  const [facts, setFacts] = useState<Fact[] | "loading" | "error">("loading");
  const load = useCallback(() => {
    let live = true;
    setFacts("loading");
    fetchFacts(site.id).then(
      (f) => live && setFacts(f),
      () => live && setFacts("error"),
    );
    return () => {
      live = false;
    };
  }, [site.id]);
  useEffect(load, [load]);

  return (
    <Sheet title={siteName(site)} onClose={onClose}>
      <PhotoStrip siteId={site.id} />
      {facts === "loading" ? (
        <p className={styles.line} role="status">{t("facts.loading")}</p>
      ) : facts === "error" ? (
        <>
          <p className={styles.line} role="alert">{t("facts.error")}</p>
          <Button variant="secondary" block onClick={load}>{t("try_again")}</Button>
        </>
      ) : (
        facts.length > 0 && <FactList facts={facts} />
      )}
    </Sheet>
  );
}

export function FactList({ facts }: { facts: Fact[] }) {
  return (
    <>
      <h3 className={styles.heading}>{t("facts.title")}</h3>
      <ul className={styles.facts} lang="en">
        {facts.map((f) => (
          <li key={f.text} className={styles.fact}>
            <p className={styles.text}>{f.text}</p>
            <p className={styles.sources}>
              {f.sources.map((s, i) => (
                <span key={`${s.name}${i}`}>
                  {i > 0 && ", "}
                  {s.url ? (
                    <a className={styles.link} href={s.url} target="_blank" rel="noopener noreferrer">
                      {s.name}
                    </a>
                  ) : (
                    s.name
                  )}
                </span>
              ))}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

import { LANG, t } from "../i18n/t";
import { photosFor } from "./photos";
import styles from "./PhotoStrip.module.css";

/** The site's historical photos one under the other, so that nothing has to be swiped; renders nothing when the site has none. */
export function PhotoStrip({ siteId }: { siteId: string }) {
  const photos = photosFor(siteId);
  if (photos.length === 0) return null;
  return (
    <ul className={styles.strip} aria-label={t("photos.label")}>
      {photos.map((p) => (
        <li key={p.file} className={styles.item}>
          <figure className={styles.figure}>
            <img className={styles.img} src={`/photos/${siteId}/${p.file}`} alt={p.caption[LANG]} loading="lazy" />
            <figcaption className={styles.caption}>
              {p.year} · {p.caption[LANG]}
              <span className={styles.credit}>{p.credit}</span>
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}

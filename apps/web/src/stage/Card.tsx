import type { CSSProperties } from "react";
import { LANG, siteName, t } from "../i18n/t";
import type { StagePhoto } from "../phone/photos";
import type { PhoneSite } from "../sites/sites";
import styles from "./Card.module.css";
import { useFree } from "./useFree";

/** A cabinet card of the 1880s: the photograph on cream board, with its year and its source under it. */
export function CabinetCard({ photo }: { photo: StagePhoto }) {
  return (
    <figure key={photo.url} className={styles.card} style={{ "--ratio": photo.ratio } as CSSProperties}>
      <img className={styles.photo} src={photo.url} alt={photo.caption[LANG]} />
      <figcaption className={styles.foot}>
        <span className={styles.year}>{photo.year}</span>
        <span className={styles.credit}>{photo.credit}</span>
      </figcaption>
    </figure>
  );
}

/** The back of an old postcard, addressed to a place: what is seen of it before anyone has arrived. */
export function Postcard({ site, message }: { site: PhoneSite; message: string }) {
  return (
    <div className={`${styles.card} ${styles.post}`} role="img" aria-label={`${siteName(site)}. ${message}`}>
      <span className={styles.printed} lang="ro">Carte poștală</span>
      <svg className={styles.stamp} viewBox="0 0 172 214" aria-hidden="true" focusable="false">
        <path d="M2 2h168v210H2zM12 12h148v190H12zM86 172v-68M58 172h56M66 98l-8-40 28-20 28 20-8 40z" />
      </svg>
      <span className={styles.message}>{message}</span>
      <span className={styles.address}>
        <span>{siteName(site)}</span>
        <span>Timișoara</span>
        <span />
      </span>
    </div>
  );
}

/** The stage without the map: one card in the free part of the screen. */
export function CardStage({ site, photo, message, years }: { site: PhoneSite; photo?: StagePhoto; message?: string; /** Keep room for the year buttons. */ years?: boolean }) {
  const free = useFree(years);
  const area: CSSProperties = { left: free.left, right: free.right, top: free.top, bottom: free.bottom };
  return (
    <div className={styles.area} style={area}>
      {photo ? <CabinetCard photo={photo} /> : <Postcard site={site} message={message ?? t("card.here")} />}
    </div>
  );
}

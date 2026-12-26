import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { setBedMuted } from "../audio/engine";
import { useBed } from "../audio/useBed";
import { Dock, DockHead, DockLog, DockNote, DockTray, type TrayItem } from "../dock/Dock";
import { Screen } from "../dock/Screen";
import { LANG, siteName, t } from "../i18n/t";
import { testimoniesFor } from "../memorial/testimonies";
import { markLeft } from "../nav/left";
import { useArrival } from "../nav/useArrival";
import { readDemo } from "../sensors/demo";
import { requestCompass, type PrimerResult } from "../sensors/primer";
import { useGeolocation } from "../sensors/useGeolocation";
import type { PhoneSite } from "../sites/sites";
import { Between } from "./Between";
import { Candle } from "./Candle";
import styles from "./Memorial.module.css";
import { firstPhoto, stagePhotos } from "./photos";
import { PhotoStrip } from "./PhotoStrip";
import { PlaceStage } from "./PlaceStage";
import { Sheet } from "./Sheet";
import { Testimony } from "./Testimony";

/** Memorial view (DESIGN.md 7.11): the candle, the testimonies when there are any, the photographs. No glow, count or window. */
export function Memorial({ site, demo, remote, primer, notice }: { site: PhoneSite; demo: boolean; remote: boolean; primer: PrimerResult; notice?: ReactNode }) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const [view, setView] = useState<"memorial" | "between">("memorial");
  const [sheet, setSheet] = useState<"testimonies" | "photos" | null>(null);
  const [photo, setPhoto] = useState(() => firstPhoto(site.id));
  const [playingId, setPlayingId] = useState<string | null>(null);
  const name = siteName(site);
  const items = testimoniesFor(site.id, LANG);
  useBed(site.id, null, view !== "between");

  useEffect(() => {
    setBedMuted(playingId !== null);
  }, [playingId]);
  useEffect(() => () => setBedMuted(false), []);

  const stop = useCallback((id: string) => setPlayingId((p) => (p === id ? null : p)), []);

  const { position } = useGeolocation(demo ? readDemo(search, site.id) : null);
  // The memorial is never closed behind the visitor; it only gives way to the next place, and never during a testimony.
  useArrival({ position, fromId: site.id, busy: () => playingId !== null, off: demo || remote || view === "between", primer });

  if (view === "between") {
    return <Between from={site} primer={primer} demo={demo} remote={remote} onBack={() => setView("memorial")} />;
  }

  const walk = () => {
    // The demo primer asks for no motion permission; on an iPhone the prompt must come from this tap.
    if (demo && !new URLSearchParams(search).has("heading")) void requestCompass();
    setPlayingId(null);
    setSheet(null);
    setView("between");
  };
  const home = () => {
    markLeft(site, false);
    navigate(`/${search}`, { state: primer });
  };
  const tray: TrayItem[] = [
    ...(items.length > 0 ? [{ id: "testimonies", icon: "voice" as const, label: t("memorial.testimonies"), onPress: () => setSheet("testimonies") }] : []),
    ...(stagePhotos(site.id).length > 0 ? [{ id: "photos", icon: "book" as const, label: t("photos.label"), onPress: () => setSheet("photos") }] : []),
    { id: "next", icon: "walk", label: t("next_site"), onPress: walk },
  ];

  return (
    <Screen demo={demo} onHome={home} stage={<PlaceStage site={site} photo={photo} onPhoto={setPhoto} />}>
      <Dock label={name}>
        {notice && <DockNote>{notice}</DockNote>}
        <DockHead name={name} />
        <DockLog quiet>{t("memorial.lead")}</DockLog>
        <div className={styles.candle}>
          <Candle siteId={site.id} demo={demo} />
        </div>
        <DockTray items={tray} />
      </Dock>
      {sheet === "testimonies" && (
        <Sheet
          title={t("memorial.testimonies")}
          onClose={() => {
            setPlayingId(null);
            setSheet(null);
          }}
        >
          <p className={styles.narrator}>{t("memorial.narrator")}</p>
          <ul className={styles.list}>
            {items.map((item) => (
              <Testimony key={item.id} item={item} active={playingId === item.id} onStart={() => setPlayingId(item.id)} onStop={() => stop(item.id)} />
            ))}
          </ul>
        </Sheet>
      )}
      {sheet === "photos" && (
        <Sheet title={t("photos.label")} onClose={() => setSheet(null)}>
          <PhotoStrip siteId={site.id} />
        </Sheet>
      )}
    </Screen>
  );
}

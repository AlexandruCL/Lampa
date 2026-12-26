import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { getAudioContext, unlockAudio } from "../audio/context";
import { useNavAudio } from "../audio/useNavAudio";
import { useWhispers } from "../audio/useWhispers";
import { Button, Notice } from "../components";
import { Dock, DockControls, DockHead, DockNote, SideButton } from "../dock/Dock";
import { Screen } from "../dock/Screen";
import { siteName, t } from "../i18n/t";
import { bearingDeg, haversineM } from "../geo/geo";
import { MAX_ACCURACY_M, type Fix } from "../geo/geofence";
import { appleMapsUrl, googleMapsUrl, isIPhone } from "../nav/maps";
import { suggestNext } from "../nav/score";
import { useArrival } from "../nav/useArrival";
import { visitedSites } from "../nav/visited";
import { readDemo } from "../sensors/demo";
import { blendHeading } from "../sensors/heading";
import { requestCompass, type PrimerResult } from "../sensors/primer";
import { useCompass } from "../sensors/useCompass";
import { useGeolocation } from "../sensors/useGeolocation";
import { useWeakFix } from "../sensors/useWeakFix";
import { BRIDGES, findSite, PLACES, SITES, type PhoneSite } from "../sites/sites";
import { CardStage } from "../stage/Card";
import { FlatMap } from "../stage/FlatMap";
import { MapStage } from "../stage/MapStage";
import type { CardFace } from "../stage/table";
import { ArrivedNotice } from "./ArrivedNotice";
import styles from "./Between.module.css";
import { CompassCard } from "./CompassCard";
import { CompassDial } from "./CompassDial";
import { Sheet } from "./Sheet";
import { SitesList } from "./SitesList";
import { useCityGlow } from "./useCityGlow";

type BetweenProps = {
  from: PhoneSite | null; // the site just left; null on "/"
  primer: PrimerResult;
  demo: boolean;
  remote: boolean;
  notice?: ReactNode; // the location-denied Notice of 7.1
  onBack?: () => void;
  onTarget?: (siteId: string) => void; // Patrick: the beacon follows the chosen site
  skip?: string; // on "/": the place the visitor has just stepped back from
  initialTarget?: string; // the site suggest_next_site chose; used as the first targetId
};

const LANTERN_MS = 10000;
/** The cards on the map keep what stands on them. */
const NO_FACES: ReadonlyMap<string, CardFace> = new Map();

const open = (url: string) => window.open(url, "_blank", "noopener");

/** Between sites (DESIGN.md 7.8). */
export function Between({ from, primer, demo, remote, notice, onBack, onTarget, skip, initialTarget }: BetweenProps) {
  const { search } = useLocation();
  const navigate = useNavigate();
  const injected = demo ? readDemo(search, from?.id) : null;
  const { position, status } = useGeolocation(injected);
  const { heading } = useCompass(injected && new URLSearchParams(search).has("heading") ? injected : null);
  const city = useCityGlow();

  // The last fix good enough for distance, bearing and score.
  const good = useRef<Fix | null>(null);
  if (position && position.accuracy <= MAX_ACCURACY_M) good.current = position;
  const here = good.current;

  const [targetId, setTargetId] = useState<string | null>(initialTarget ?? null);
  const [list, setList] = useState(remote);
  const next = useMemo(
    () => suggestNext({ sites: SITES, position: here, glow: city.glow, visited: visitedSites() }),
    [here, city.glow],
  );
  // the list also has the bridges, after the sites; LAMPA itself never suggests one
  const places = useMemo(() => [...next.ranked, ...suggestNext({ sites: BRIDGES, position: here, glow: null, visited: new Set() }).ranked.map((r) => ({ ...r, tag: null }))], [next, here]);
  const shown = (targetId ? findSite(targetId) : next.suggestion?.site) ?? null;
  const shownId = shown?.id ?? null;
  useNavAudio({ position: here, heading: blendHeading(heading, position), targetId: shownId, demo });
  useWhispers(shownId, here, blendHeading(heading, position));

  useEffect(() => {
    if (shownId) onTarget?.(shownId);
  }, [shownId]); // eslint-disable-line react-hooks/exhaustive-deps

  // A place on the way opens too, unless the visitor chose another one: then it only says so.
  const arrival = useArrival({
    position,
    fromId: from?.id ?? skip,
    busy: (at) => targetId !== null && at.id !== targetId,
    off: remote,
    compass: true,
    primer,
  });
  // Back from another app: the AudioContext may have been suspended.
  const [audioOff, setAudioOff] = useState(false);
  useEffect(() => {
    const ctx = getAudioContext();
    const check = () => document.visibilityState === "visible" && setAudioOff(ctx.state !== "running");
    const onState = () => ctx.state === "running" && setAudioOff(false);
    document.addEventListener("visibilitychange", check);
    ctx.addEventListener("statechange", onState);
    return () => {
      document.removeEventListener("visibilitychange", check);
      ctx.removeEventListener("statechange", onState);
    };
  }, []);

  const [choose, setChoose] = useState(false);
  const iphone = isIPhone(navigator.userAgent);

  // Lantern dim (6.12): idle for LANTERN_MS dims the view; the waking tap or key does nothing else.
  const [dim, setDim] = useState(false);
  const held = list || choose;
  useEffect(() => {
    if (held) return setDim(false);
    let dimmed = false;
    let swallow = false; // the click/keyup that follows a swallowed pointerdown/keydown
    let timer = 0;
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setDim((dimmed = true)), LANTERN_MS);
    };
    const wake = (e: Event) => {
      if (dimmed) {
        e.stopPropagation();
        e.preventDefault();
        swallow = true;
        setDim((dimmed = false));
      }
      arm();
    };
    const eat = (e: Event) => {
      if (!swallow) return;
      swallow = false;
      e.stopPropagation();
      e.preventDefault();
    };
    const opts = { capture: true } as const;
    document.addEventListener("pointerdown", wake, opts);
    document.addEventListener("keydown", wake, opts);
    document.addEventListener("click", eat, opts);
    document.addEventListener("keyup", eat, opts);
    arm();
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", wake, opts);
      document.removeEventListener("keydown", wake, opts);
      document.removeEventListener("click", eat, opts);
      document.removeEventListener("keyup", eat, opts);
    };
  }, [held]);

  const bearing = here && shown ? bearingDeg(here, shown) : null;
  const facing = blendHeading(heading, position);
  const locationOff = status === "denied" || status === "unavailable";
  const weak = useWeakFix(position);
  const turn = (step: number) => {
    const i = PLACES.findIndex((p) => p.id === shownId);
    setTargetId(PLACES[(i + step + PLACES.length) % PLACES.length]!.id);
  };
  // An iPhone asks for the compass only in a tap, and here once more when it was refused before.
  const [asked, setAsked] = useState(primer.compass);
  const noCompass = asked === "denied" && facing === null && !demo;

  return (
    <>
      <Screen
        demo={demo}
        dim={dim}
        onHome={from ? () => navigate(`/${search}`, { state: primer }) : onBack}
        stage={
          <MapStage
            at={shownId}
            faces={NO_FACES}
            glow={city.glow}
            you={here}
            fallback={shown ? <CardStage site={shown} message={t(shown.is_memorial ? "card.memorial" : "card.closed")} /> : <FlatMap />}
          />
        }
      >
        <Dock label={t("compass.title")}>
          {arrival.waiting ? (
            <DockNote>
              <ArrivedNotice site={arrival.waiting} onOpen={arrival.open} />
            </DockNote>
          ) : audioOff ? (
            <DockNote>
              <Notice variant="info" icon="headphones">
                <Button variant="quiet" onClick={async () => setAudioOff((await unlockAudio()) === "blocked")}>
                  {t("between.tap_listen")}
                </Button>
              </Notice>
            </DockNote>
          ) : (
            notice && <DockNote>{notice}</DockNote>
          )}
          {shown && (
            <>
              <DockHead name={siteName(shown)} onPrev={() => turn(-1)} onNext={() => turn(1)} prevLabel={t("city.prev")} nextLabel={t("city.next")} />
              <CompassCard
                site={shown}
                distanceM={here ? haversineM(here, shown) : null}
                bearing={bearing}
                heading={facing}
                weak={position !== null && position.accuracy > MAX_ACCURACY_M}
                locationOff={locationOff}
                glow={city.glow?.[shown.id] ?? null}
                connected={city.connected}
                allVisited={next.allVisited}
              />
            </>
          )}
          <DockControls
            left={onBack && <SideButton icon="back" label={from ? t("back_to", { name: siteName(from) }) : t("city.back")} onClick={onBack} />}
            right={<SideButton icon="walk" label={t("compass.places")} onClick={() => setList(true)} />}
          >
            <CompassDial bearing={locationOff ? null : bearing} heading={facing} weak={position !== null && position.accuracy > MAX_ACCURACY_M} />
          </DockControls>
          <div className={styles.actions}>
            {noCompass && (
              <Button variant="primary" size="l" block onClick={() => void requestCompass().then(setAsked)}>
                {t("site.compass")}
              </Button>
            )}
            {shown && !remote && (locationOff || weak || demo) && (
              <Button variant="primary" size="l" block onClick={() => arrival.open(shown)}>
                {t("place.here_now")}
              </Button>
            )}
            <Button variant="secondary" size="l" block onClick={() => (iphone ? setChoose(true) : shown && open(googleMapsUrl(shown)))}>
              {t("between.open_maps")}
            </Button>
          </div>
        </Dock>
      </Screen>
      {list && (
        <SitesList
          ranked={places}
          glow={city.glow}
          connected={city.connected}
          allVisited={next.allVisited}
          fromId={from?.id ?? null}
          remote={remote}
          onClose={() => setList(false)}
          onPick={(id) => {
            if (remote) navigate(`/s/${id}${search}`, { state: primer });
            else if (id === from?.id && onBack) onBack();
            else {
              setTargetId(id);
              setList(false);
            }
          }}
        />
      )}
      {choose && (
        <Sheet title={t("between.open_maps")} onClose={() => setChoose(false)}>
          <div className={styles.actions}>
            <Button variant="secondary" size="l" block onClick={() => shown && open(appleMapsUrl(shown))}>{t("between.apple_maps")}</Button>
            <Button variant="secondary" size="l" block onClick={() => shown && open(googleMapsUrl(shown))}>{t("between.google_maps")}</Button>
          </div>
        </Sheet>
      )}
    </>
  );
}

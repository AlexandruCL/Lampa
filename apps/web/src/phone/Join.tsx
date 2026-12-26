import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { unlockAudio } from "../audio/context";
import { Button, Icon, Notice } from "../components";
import { siteName, t, type Key } from "../i18n/t";
import { glowWord } from "../screen/glow";
import { markVisited } from "../nav/visited";
import { isDemo } from "../sensors/demo";
import { primeDevice, type PrimerResult } from "../sensors/primer";
import { fetchSite } from "../api/sites";
import { Dock, DockHead, DockLog, DockNote } from "../dock/Dock";
import { Screen } from "../dock/Screen";
import { CITY, findSite, isBridge, PLACES, type PhoneSite } from "../sites/sites";
import { CardStage } from "../stage/Card";
import { FlatMap } from "../stage/FlatMap";
import { MapStage } from "../stage/MapStage";
import type { CardFace } from "../stage/table";
import { PhoneFinale } from "../finale/PhoneFinale";
import { CityHome } from "./CityHome";
import styles from "./Join.module.css";
import { Memorial } from "./Memorial";
import { RoseWindow } from "./RoseWindow";
import { SiteView } from "./SiteView";
import { useCity } from "./useCity";
import { fetchStoredWindow } from "./useSiteGlow";

// A reload clears this, so history state from before it is ignored: the AudioContext needs a new tap.
let primedThisLoad = false;
// This load's primer result: a back to "/" or a site page after the tap has no history state to read it from.
let lastPrimer: PrimerResult | null = null;

const EMPTY_PANES: null[] = Array(48).fill(null);

const CITY_LINE: Record<ReturnType<typeof glowWord>, Key> = {
  Asleep: "join.city_asleep",
  Waking: "join.city_waking",
  Awake: "join.city_awake",
  "Fully lit": "join.city_fully_lit",
};

const ASLEEP_FACES: ReadonlyMap<string, CardFace> = new Map(PLACES.map((p) => [p.id, "closed"]));

/** The mean glow of the sites in words (Cristea). */
function CityLine() {
  const { mean } = useCity();
  const name = siteName(CITY);
  return <>{mean === null ? t("join.asleep", { name }) : t(CITY_LINE[glowWord(mean)], { name, pct: Math.round(mean * 100) })}</>;
}

/** The stage before the visitor has woken anything: the lamplight is low and every card shows its back. */
function AsleepStage({ site }: { site?: PhoneSite }) {
  return (
    <MapStage
      at={site?.id ?? null}
      site={site}
      faces={ASLEEP_FACES}
      dim
      fallback={site ? <CardStage site={site} message={t(site.is_memorial ? "card.memorial" : "card.here")} /> : <FlatMap />}
    />
  );
}

/** Join and permission primer (DESIGN.md 7.1). */
export default function Join({ siteId }: { siteId?: string }) {
  const { search, state } = useLocation();
  const navigate = useNavigate();
  const demo = isDemo(search);
  const [result, setResult] = useState<PrimerResult | null>(primedThisLoad ? ((state as PrimerResult | null) ?? lastPrimer) : null);
  const [busy, setBusy] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(result?.audio === "blocked");

  const bundled = siteId === undefined ? undefined : findSite(siteId);
  // undefined: looking; null: 404; "error": any other failure. A bundled site never fetches.
  const [fetched, setFetched] = useState<PhoneSite | null | "error" | undefined>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (siteId === undefined || bundled) return;
    let live = true;
    setFetched(undefined);
    fetchSite(siteId).then(
      (s) => live && setFetched(s),
      () => live && setFetched("error"),
    );
    return () => {
      live = false;
    };
  }, [siteId, bundled, attempt]);
  const site = bundled ?? (typeof fetched === "object" ? (fetched ?? undefined) : undefined);
  const city = siteId === undefined;
  const name = city ? "Timișoara" : site && siteName(site);

  useEffect(() => {
    if (result && site?.is_memorial) markVisited(site.id);
  }, [result, site]);

  // DESIGN.md 7.1: the asleep window shows the site's real panes. It starts dark and fills when the API answers.
  const [asleepPanes, setAsleepPanes] = useState<(string | null)[]>(EMPTY_PANES);
  const windowSiteId = site && !site.is_memorial && !isBridge(site) ? site.id : undefined;
  useEffect(() => {
    setAsleepPanes(EMPTY_PANES);
    if (windowSiteId === undefined) return;
    let live = true;
    void fetchStoredWindow(windowSiteId).then((stored) => live && stored && setAsleepPanes(stored.panes));
    return () => {
      live = false;
    };
  }, [windowSiteId]);

  if (!city && !site && fetched !== null) {
    const failed = fetched === "error";
    return (
      <Screen demo={demo} stage={null}>
        <Dock label="LAMPA">
          {failed ? (
            <>
              <DockNote>
                <Notice variant="error">{t("join.unreachable")}</Notice>
              </DockNote>
              <Button variant="secondary" size="l" block onClick={() => setAttempt((n) => n + 1)}>
                {t("join.try_again")}
              </Button>
            </>
          ) : (
            <DockLog quiet live>
              {t("join.looking")}
            </DockLog>
          )}
        </Dock>
      </Screen>
    );
  }

  if (!city && !site) {
    return (
      <Screen demo={demo} stage={null}>
        <Dock label="LAMPA">
          <DockHead name={t("join.not_found")} />
          <div className={styles.actions}>
            <Button variant="primary" size="l" block onClick={() => navigate("/")}>
              {t("join.show_all")}
            </Button>
          </div>
        </Dock>
      </Screen>
    );
  }

  const tap = async () => {
    setBusy(true);
    primedThisLoad = true;
    const r = await primeDevice({ demo });
    lastPrimer = r;
    setBusy(false);
    setResult(r);
    setAudioBlocked(r.audio === "blocked");
  };

  const memorial = !!site?.is_memorial;

  if (result) {
    const notice = audioBlocked ? (
      <Notice variant="info" icon="headphones">
        <Button variant="quiet" onClick={async () => setAudioBlocked((await unlockAudio()) === "blocked")}>
          {t("join.tap_listen")}
        </Button>
      </Notice>
    ) : (
      result.location === "denied" && (
        <Notice variant="info">{t("join.location_off")}</Notice>
      )
    );
    const remote = new URLSearchParams(search).get("mode") === "remote";
    if (city) {
      return (
        <>
          <CityHome primer={result} demo={demo} remote={remote} notice={(audioBlocked && notice) || undefined} />
          <PhoneFinale />
        </>
      );
    }
    return memorial ? (
      <Memorial site={site!} demo={demo} remote={remote} primer={result} notice={notice || undefined} />
    ) : (
      <>
        <SiteView
          key={site!.id}
          site={site!}
          demo={demo}
          remote={remote}
          notice={notice || undefined}
          primer={result}
          arrived={primedThisLoad && (state as { arrived?: boolean } | null)?.arrived === true}
        />
        <PhoneFinale site={site!} />
      </>
    );
  }

  return (
    <Screen demo={demo} stage={<AsleepStage site={site} />}>
      {/* DESIGN.md 7.1: the asleep window shows the site's real panes. */}
      {windowSiteId && (
        <div className={styles.glass}>
          <RoseWindow name={name!} size="s" filled={asleepPanes} />
        </div>
      )}
      <Dock label={name}>
        <DockHead name={name!} />
        <DockLog quiet>{memorial ? t("memorial.lead") : city ? <CityLine /> : t("join.asleep", { name: name! })}</DockLog>
        <p className={styles.hint}>
          <Icon name="headphones" />
          {t("join.headphones")}
        </p>
        <div className={styles.actions}>
          <Button variant="primary" size="l" block loading={busy} onClick={tap}>
            {memorial
              ? t("join.listen")
              : city
                ? t(busy ? "join.waking_city" : "join.wake_city")
                : t(busy ? "join.waking" : "join.wake", { name: name! })}
          </Button>
        </div>
        <p className={styles.keep}>{t("join.keep_open")}</p>
      </Dock>
    </Screen>
  );
}

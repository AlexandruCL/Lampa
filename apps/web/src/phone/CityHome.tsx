import { useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { unlockAudio } from "../audio/context";
import { Notice, RoundControl } from "../components";
import { Dock, DockControls, DockHead, DockLog, DockNote, DockQuestions, DockTray, SideButton } from "../dock/Dock";
import { BarButton, Screen } from "../dock/Screen";
import { OwnFinale } from "../finale/PhoneFinale";
import { haversineM } from "../geo/geo";
import { MAX_ACCURACY_M, type Fix } from "../geo/geofence";
import { siteName, t, type Key } from "../i18n/t";
import { LampCall, lampMood } from "../lamp/LampCall";
import { LampPill } from "../lamp/LampPill";
import { LampsSheet } from "../lamp/LampsSheet";
import { formatDistance } from "../nav/format";
import { lastLeft } from "../nav/left";
import { suggestNext } from "../nav/score";
import { useArrival } from "../nav/useArrival";
import { visitedSites } from "../nav/visited";
import { readDemo } from "../sensors/demo";
import { requestCompass, type PrimerResult } from "../sensors/primer";
import { useGeolocation } from "../sensors/useGeolocation";
import { useWeakFix } from "../sensors/useWeakFix";
import { CITY, findSite, isBridge, PLACES, SITES, type PhoneSite } from "../sites/sites";
import { FlatMap } from "../stage/FlatMap";
import { MapStage } from "../stage/MapStage";
import { CardStage } from "../stage/Card";
import type { CardFace } from "../stage/table";
import { visitorLang } from "../talk/lang";
import type { Question } from "../talk/questions";
import { askForMic, Talk } from "../talk/Talk";
import { useAnswers } from "../talk/useAnswers";
import { ArrivedNotice } from "./ArrivedNotice";
import { Between } from "./Between";
import { cityQuestions } from "./cityQuestions";
import { CitySheet } from "./CitySheet";
import { emptyWindow } from "./panes";
import { firstPhoto, stagePhotos } from "./photos";
import { useCity } from "./useCity";

type Props = { primer: PrimerResult; demo: boolean; remote: boolean; notice?: ReactNode };

const NO_PANES = () => {};
/** So near that the geofence should have opened the place. */
const NEAR_M = 200;
const LAMP_SITES = SITES.filter((s) => s.lamp);

/** What a place still closed says of itself. */
const closedLine = (site: PhoneSite): Key => (site.is_memorial ? "place.closed_memorial" : isBridge(site) ? "place.closed_bridge" : "place.closed");

/** A place that was woken on this visit shows its photograph; every other card keeps its back to the visitor. */
export function cityFaces(visited: ReadonlySet<string>): Map<string, CardFace> {
  return new Map(PLACES.map((p) => [p.id, visited.has(p.id) ? stagePhotos(p.id, isBridge(p))[firstPhoto(p.id)]! : "closed"]));
}

/** The first screen: the city on its paper map, and the lamp that talks to it. A place on the map is chosen here and walked to. */
export function CityHome({ primer, demo, remote, notice }: Props) {
  const { search } = useLocation();
  const navigate = useNavigate();
  const city = useCity();
  const { position, status } = useGeolocation(demo ? readDemo(search) : null);
  const good = useRef<Fix | null>(null);
  if (position && position.accuracy <= MAX_ACCURACY_M) good.current = position;
  const here = good.current;

  const [at, setAt] = useState<string | null>(null);
  const [view, setView] = useState<"home" | "talk" | "walk">("home");
  const [walkTo, setWalkTo] = useState<string | undefined>();
  const [mic, setMic] = useState<Promise<"granted" | "denied"> | null>(null);
  const [typing, setTyping] = useState(false);
  const [sheet, setSheet] = useState<"window" | "lamps" | null>(null);
  const [talked, setTalked] = useState(false);
  const [moment, setMoment] = useState(false);

  const [left] = useState(lastLeft);
  const [leftLine, setLeftLine] = useState(left?.byWalking ?? false);

  const [faces] = useState(() => cityFaces(visitedSites()));
  const next = useMemo(() => suggestNext({ sites: SITES, position: here, glow: city.glow, visited: visitedSites() }).suggestion, [here, city.glow]);
  const nextLamp = useMemo(() => suggestNext({ sites: LAMP_SITES, position: here, glow: city.glow, visited: visitedSites() }).suggestion, [here, city.glow]);
  const [lang] = useState(() => visitorLang(navigator.language));
  const questions = cityQuestions(lang, next);
  const [answered, setAnswered] = useState<Question | null>(null);
  const answers = useAnswers(lang, setAnswered);

  const arrival = useArrival({
    position,
    fromId: left?.site.id,
    busy: () => view === "talk" || sheet !== null || moment || answers.playing !== null,
    off: remote || demo || view === "walk", // the compass view follows the arrival itself
    primer,
  });
  const inside = arrival.insideId === null ? undefined : findSite(arrival.insideId);

  const site = at ? findSite(at) : undefined;
  const locationOff = remote || status === "denied" || status === "unavailable" || primer.location !== "granted";
  const weak = useWeakFix(position);

  const pick = (id: string | null) => {
    answers.stop();
    setLeftLine(false);
    setAt(id);
  };
  const walk = (id?: string) => {
    // The demo primer asks for no motion permission; on an iPhone the prompt must come from this tap.
    if (demo && !new URLSearchParams(search).has("heading")) void requestCompass();
    answers.stop();
    setSheet(null);
    setWalkTo(id);
    setView("walk");
  };
  const talk = (withKeys: boolean) => {
    answers.stop();
    setMic(askForMic());
    setTalked(true);
    setTyping(withKeys);
    setView("talk");
  };
  const open = (id: string) => navigate(`/s/${id}${search}`, { state: primer });
  // Said while the place waits for the visitor, or while they are still at the one they stepped back from.
  const arrivedNotice = inside && <ArrivedNotice site={inside} onOpen={arrival.open} />;

  if (view === "walk") {
    return <Between from={null} primer={primer} demo={demo} remote={remote || primer.location === "denied"} notice={notice} initialTarget={walkTo} skip={arrival.skip} onBack={() => setView("home")} />;
  }

  const stage = (
    <MapStage
      at={at}
      faces={faces}
      glow={city.glow}
      lamps={city.lamps?.litToday ?? 0}
      candles={city.candles}
      you={here}
      onPick={view === "talk" ? undefined : pick}
      fallback={site ? <CardStage site={site} message={t(site.is_memorial ? "card.memorial" : "card.closed")} /> : <FlatMap onPick={pick} />}
    />
  );
  const end = <LampPill lamps={city.lamps} connected={city.connected} />;

  if (view === "talk" && mic) {
    return (
      <Screen demo={demo} stage={stage} end={end}>
        <Dock label={siteName(CITY)}>
          {arrivedNotice && <DockNote>{arrivedNotice}</DockNote>}
          <Talk
            site={CITY}
            demo={demo}
            remote={remote}
            mic={mic}
            typing={typing}
            questions={questions}
            here={here}
            onBack={() => setView("home")}
            onNextSite={walk}
            panes={emptyWindow}
            addPane={NO_PANES}
          />
        </Dock>
      </Screen>
    );
  }

  if (site) {
    const turn = (step: number) => pick(PLACES[(PLACES.indexOf(site) + step + PLACES.length) % PLACES.length]!.id);
    const away = here && !locationOff ? haversineM(here, site) : null;
    const isHere = inside?.id === site.id;
    // GPS opens the place; the button is there only for a phone that GPS has let down.
    const byHand: Key | null =
      remote || isHere ? null : locationOff ? "place.location_off" : away !== null && away < NEAR_M ? "place.near" : weak && !demo ? "place.weak" : null;
    return (
      <Screen demo={demo} stage={stage} end={end} onHome={() => pick(null)}>
        <Dock label={siteName(site)}>
          {notice && <DockNote>{notice}</DockNote>}
          <DockHead name={siteName(site)} onPrev={() => turn(-1)} onNext={() => turn(1)} prevLabel={t("city.prev")} nextLabel={t("city.next")} />
          <DockLog live>{isHere ? t("place.at", { name: siteName(site) }) : t(closedLine(site))}</DockLog>
          {away !== null && !isHere && <DockLog quiet>{t("place.away", { distance: formatDistance(away) })}</DockLog>}
          {byHand && <DockLog quiet>{t(byHand)}</DockLog>}
          <DockControls left={<SideButton icon="back" label={t("city.back")} onClick={() => pick(null)} />}>
            {remote || isHere ? (
              <RoundControl dock state="idle" icon="next" label={t("place.open", { name: siteName(site) })} onTap={() => open(site.id)} />
            ) : (
              <RoundControl dock state="idle" icon="walk" label={t("place.walk")} onTap={() => walk(site.id)} />
            )}
          </DockControls>
          {(byHand || demo) && <DockTray items={[{ id: "here", icon: "here", label: t("place.here_now"), onPress: () => open(site.id) }]} />}
        </Dock>
      </Screen>
    );
  }

  return (
    <Screen demo={demo} stage={stage} end={<BarButton icon="window" label={t("city.window")} onClick={() => setSheet("window")} />}>
      <Dock label={t("city.title")}>
        {arrivedNotice ? <DockNote>{arrivedNotice}</DockNote> : notice && !answered && <DockNote>{notice}</DockNote>}
        <DockHead name={t("city.title")} />
        {answers.failed && (
          <DockNote>
            <Notice variant="error">{t("talk.play_failed")}</Notice>
          </DockNote>
        )}
        {answered ? <DockLog you={answered.q}>{answered.a}</DockLog> : <DockLog quiet>{leftLine && left ? t("place.left", { name: siteName(left.site) }) : t("city.line")}</DockLog>}
        <DockQuestions questions={questions} playing={answers.playing} onTap={(id) => answers.ask(questions.find((q) => q.id === id)!)} />
        <DockControls
          left={<SideButton icon="walk" label={t("city.walk")} onClick={() => walk()} />}
          right={<SideButton icon="keyboard" label={t("talk.type")} onClick={() => talk(true)} />}
        >
          <RoundControl dock state="idle" label={t("talk.tap")} onTap={() => talk(false)} />
        </DockControls>
        <LampCall
          lamps={city.lamps}
          mood={lampMood(talked || answered !== null)}
          onClick={() => {
            answers.stop();
            setSheet("lamps");
          }}
        />
      </Dock>
      {sheet === "lamps" && (
        <LampsSheet
          lamps={city.lamps}
          connected={city.connected}
          go={remote || !nextLamp ? undefined : { label: t("lamps.walk", { name: siteName(nextLamp.site) }), onGo: () => walk(nextLamp.site.id) }}
          onMoment={() => {
            void unlockAudio(); // inside the tap: iOS starts sound only there
            setSheet(null);
            setMoment(true);
          }}
          onClose={() => setSheet(null)}
        />
      )}
      {moment && <OwnFinale onEnd={() => setMoment(false)} />}
      {sheet === "window" && <CitySheet city={city} onWalk={() => walk()} onClose={() => setSheet(null)} />}
    </Screen>
  );
}

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { ThroughYears } from "../ar/ThroughYears";
import { caughtClink, readingTone, windowChord } from "../audio/note";
import { unlockAudio } from "../audio/context";
import { useBed } from "../audio/useBed";
import { useBottles } from "../audio/useBottles";
import { useWhispers } from "../audio/useWhispers";
import { KeepPrompt } from "../auth/KeepMyColours";
import { Notice, RoundControl, type IconName } from "../components";
import { Dock, DockControls, DockHead, DockLog, DockNote, DockQuestions, DockTray, SideButton, type TrayItem } from "../dock/Dock";
import { Screen } from "../dock/Screen";
import { track } from "../events";
import { siteName, t, type Key } from "../i18n/t";
import { OwnFinale } from "../finale/PhoneFinale";
import { Lamp } from "../lamp/Lamp";
import { LampCall, lampMood } from "../lamp/LampCall";
import { LampPill } from "../lamp/LampPill";
import { LampsSheet } from "../lamp/LampsSheet";
import { markLeft } from "../nav/left";
import { useArrival, usePresence } from "../nav/useArrival";
import { markVisited } from "../nav/visited";
import { openRearCamera, type CameraResult } from "../sensors/camera";
import { readDemo } from "../sensors/demo";
import { requestCompass, type CompassStatus, type PrimerResult } from "../sensors/primer";
import { useGeolocation } from "../sensors/useGeolocation";
import { isBridge, type PhoneSite } from "../sites/sites";
import { CardStage } from "../stage/Card";
import { MapStage } from "../stage/MapStage";
import type { CardFace } from "../stage/table";
import { YearPicker } from "../stage/YearPicker";
import { visitorLang } from "../talk/lang";
import { questionsFor, type Question } from "../talk/questions";
import { askForMic, Talk } from "../talk/Talk";
import { useAnswers } from "../talk/useAnswers";
import { AboutSheet } from "./AboutSheet";
import { ArrivedNotice } from "./ArrivedNotice";
import { Bells } from "./Bells";
import { Between } from "./Between";
import { ColourLens } from "./ColourLens";
import { EchoRecorder } from "./EchoRecorder";
import { GlowMark } from "./GlowMark";
import { hasYears, lampAt, listensToRiver, mainOf, offersOf, type Main, type Offer } from "./offers";
import { PaintLight } from "./PaintLight";
import { applyPane, emptyWindow } from "./panes";
import { firstPhoto, stagePhotos, yearLabels } from "./photos";
import { RoseWindow } from "./RoseWindow";
import styles from "./SiteView.module.css";
import { useSiteGlow } from "./useSiteGlow";
import { WindowSheet } from "./WindowSheet";

const CONNECT_WAIT_MS = 8000;
export const ARRIVED_LINE_MS = 4000;

const OFFER: Record<Offer, { icon: IconName; label: Key }> = {
  colours: { icon: "window", label: "site.catch" },
  echo: { icon: "echo", label: "site.echo" },
  bells: { icon: "bell", label: "site.bells" },
  about: { icon: "book", label: "site.about" },
  paint: { icon: "brush", label: "site.paint" },
  next: { icon: "walk", label: "next_site" },
};
const MAIN: Record<Main, { icon: IconName; label: Key }> = {
  talk: { icon: "mic", label: "talk.tap" },
  bottle: { icon: "river", label: "site.bottle" },
  colours: OFFER.colours,
  next: OFFER.next,
};

type View = "site" | "ar" | "lens" | "echo" | "between" | "talk" | "lamp" | "paint" | "bells";
type Props = { site: PhoneSite; demo: boolean; remote: boolean; notice?: ReactNode; primer: PrimerResult; arrived: boolean };

/** A place that is open (DESIGN.md 7.2): its photograph above, and the dock with the lamp that talks to it. */
export function SiteView({ site, demo, remote, notice, primer, arrived }: Props) {
  const navigate = useNavigate();
  const { search } = useLocation();
  const name = siteName(site);
  const live = useSiteGlow(site.id);
  const { glow, connected } = live;
  // Remote: the phone joins no gallery room, so the window holds only the visitor's own panes.
  const [local, setLocal] = useState(emptyWindow);
  const panes = remote ? local : live.panes;
  const addPane = remote ? (p: Parameters<typeof live.addPane>[0]) => setLocal((s) => applyPane(s, p)) : live.addPane;
  const [waited, setWaited] = useState(false);
  const [camera, setCamera] = useState<Promise<CameraResult> | null>(null);
  const [mic, setMic] = useState<Promise<"granted" | "denied"> | null>(null);
  const [typing, setTyping] = useState(false);
  const [view, setView] = useState<View>("site");
  const [sheet, setSheet] = useState<"about" | "window" | "lamps" | null>(null);
  const [talked, setTalked] = useState(false);
  const [moment, setMoment] = useState(false);
  useBed(site.id, glow, view !== "between" && view !== "bells", site.bed); // the bells are heard without the bed
  const bridge = isBridge(site);
  useWhispers(view === "site" && !bridge ? site.id : null, null, null); // centred, on the Site view only
  const listens = listensToRiver(site);
  const bottlePassing = useBottles(view === "site" && listens ? site.id : null); // a bridge plays only bottles from upstream
  const [motion, setMotion] = useState<CompassStatus | null>(null);
  const [echoPrompt, setEchoPrompt] = useState<string | undefined>();
  const [nextTarget, setNextTarget] = useState<string | undefined>();

  const photos = stagePhotos(site.id, bridge);
  const [photo, setPhoto] = useState(() => firstPhoto(site.id));
  const face = photos[photo];
  const faces = useMemo(() => new Map<string, CardFace>(face ? [[site.id, face]] : []), [site.id, face?.url]); // eslint-disable-line react-hooks/exhaustive-deps
  const glowHere = useMemo(() => (glow === null ? null : { [site.id]: glow }), [site.id, glow]);

  const [lang] = useState(() => visitorLang(navigator.language));
  const [questions] = useState(() => questionsFor(site.id, lang));
  const [answered, setAnswered] = useState<Question | null>(null);
  const answers = useAnswers(lang, setAnswered);

  useEffect(() => {
    track("wake", site.id);
    markVisited(site.id);
  }, [site.id]);

  const [arrivedLine, setArrivedLine] = useState(arrived);
  useEffect(() => {
    if (!arrived) return;
    const timer = setTimeout(() => setArrivedLine(false), ARRIVED_LINE_MS);
    return () => clearTimeout(timer);
  }, [arrived]);

  useEffect(() => {
    if (glow !== null) return;
    const timer = setTimeout(() => setWaited(true), CONNECT_WAIT_MS);
    return () => clearTimeout(timer);
  }, [glow]);

  // By GPS: another place opens when the visitor reaches it, and this one closes behind them; never in the middle of something.
  const { position } = useGeolocation(demo ? readDemo(search, site.id) : null);
  const busy = view !== "site" || sheet !== null || moment || answers.playing !== null;
  const watch = !demo && !remote && view !== "between"; // the compass view follows the arrival itself
  const presence = usePresence(site, position);
  // a page opened by its code, away from where GPS sees the visitor, only offers the other place
  const arrival = useArrival({ position, fromId: site.id, busy: () => busy || !presence.confirmed, off: !watch, primer });
  const hasLeft = presence.left && watch && !busy && arrival.insideId === null;
  const home = (byWalking: boolean) => {
    answers.stop();
    markLeft(site, byWalking);
    navigate(`/${search}`, { state: primer });
  };
  useEffect(() => {
    if (hasLeft) home(true);
  }, [hasLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (to: View) => {
    answers.stop();
    setSheet(null);
    setView(to);
  };
  const back = () => setView("site");
  // Each opens its sensor inside the tap: iOS asks only there.
  const openCamera = (to: "lens" | "paint" | "ar") => {
    if (to === "ar") void requestCompass(); // the photograph follows the way the phone is held
    setCamera(openRearCamera());
    go(to);
  };
  const openMotion = (to: "lamp" | "bells") => {
    // the demo primer skips the motion question; the lamp waits for the answer, the bell opens at once and rings by tap
    setMotion(null);
    void requestCompass().then(setMotion);
    go(to);
  };
  const talk = (withKeys: boolean) => {
    setTalked(true);
    setMic(askForMic());
    setTyping(withKeys);
    go("talk");
  };
  const walk = () => {
    // The demo primer asks for no motion permission; on an iPhone the prompt must come from this tap.
    if (demo && !new URLSearchParams(window.location.search).has("heading")) void requestCompass();
    setNextTarget(undefined);
    go("between");
  };
  const playMoment = () => {
    void unlockAudio(); // inside the tap: iOS starts sound only there
    answers.stop();
    setSheet(null);
    setMoment(true);
  };
  const echo = (prompt?: string) => {
    setEchoPrompt(prompt);
    go("echo");
  };
  const lamp = lampAt(site, remote);
  const act: Record<Offer | Main, () => void> = {
    talk: () => talk(false),
    bottle: () => echo(t("bottle.prompt")),
    colours: () => openCamera("lens"),
    paint: () => openCamera("paint"),
    echo: () => echo(),
    bells: () => openMotion("bells"),
    about: () => {
      answers.stop();
      setSheet("about");
    },
    next: walk,
  };

  if (view === "lens" && camera) {
    return (
      <ColourLens
        site={site}
        remote={remote}
        demo={demo}
        camera={camera}
        onBack={back}
        onReading={readingTone}
        onCaught={(reading) => caughtClink(reading)}
        onComplete={() => windowChord(panes.filled)}
        onSayWhy={() => echo(t("echo.why_colour"))}
        panes={panes}
        addPane={addPane}
      />
    );
  }
  if (view === "ar" && camera) return <ThroughYears site={site} demo={demo} camera={camera} onBack={back} />;
  if (view === "paint" && camera) return <PaintLight site={site} demo={demo} camera={camera} onBack={back} />;
  if (view === "echo") return <EchoRecorder site={site} demo={demo} prompt={echoPrompt} onBack={back} />;
  if (view === "between") {
    return <Between from={site} primer={primer} demo={demo} remote={remote} initialTarget={nextTarget} onBack={back} />;
  }
  if (view === "lamp" && motion) {
    return <Lamp site={site} demo={demo} lamps={live.lamps} connected={connected} motion={motion} onBack={back} />;
  }
  if (view === "bells") return <Bells site={site} demo={demo} motion={motion} bell={live.bell} harmony={live.harmony} onBack={back} />;

  const main = mainOf(site);
  // the left of the lamp shows the place through the years; from afar, its photographs and facts
  const side = main !== "talk" || photos.length === 0 ? null : hasYears(site, remote) ? "ar" : "about";
  const tray: TrayItem[] = offersOf(site, remote).filter((o) => o !== side).map((o) => ({ id: o, icon: OFFER[o].icon, label: t(OFFER[o].label), onPress: act[o] }));
  const talking = view === "talk" && mic !== null;
  const line = arrivedLine
    ? t("site.waking", { name })
    : listens
      ? t(bottlePassing ? "bottle.passing" : "bottle.quiet")
      : bridge
        ? t("bottle.prompt")
        : main === "talk"
          ? t("talk.hello", { name })
          : t("site.open", { name });

  return (
    <Screen
      demo={demo}
      onHome={() => home(false)}
      end={talking && lamp && <LampPill lamps={live.lamps} connected={connected} />}
      stage={
        <>
          <MapStage
            at={site.id}
            site={site}
            faces={faces}
            glow={glowHere}
            lamps={live.lamps?.litToday ?? 0}
            years={photos.length > 1}
            fallback={<CardStage site={site} photo={photos[photo]} years={photos.length > 1} />}
          />
          <YearPicker labels={yearLabels(photos)} value={photo} onPick={setPhoto} />
        </>
      }
    >
      {!bridge && !talking && (
        <button type="button" className={styles.glass} aria-label={t("site.window")} onClick={() => setSheet("window")}>
          <RoseWindow name={name} size="s" filled={panes.filled} glow={glow !== null && glow >= 0.15 ? glow : undefined} />
        </button>
      )}
      <Dock label={name}>
        {arrival.waiting && (
          <DockNote>
            <ArrivedNotice site={arrival.waiting} onOpen={arrival.open} />
          </DockNote>
        )}
        {talking ? (
          <Talk
            site={site}
            demo={demo}
            remote={remote}
            mic={mic}
            typing={typing}
            onBack={back}
            panes={panes}
            addPane={addPane}
            onEcho={echo}
            onNextSite={(id) => {
              setNextTarget(id);
              setView("between");
            }}
          />
        ) : (
          <>
            {notice && !answered ? (
              <DockNote>{notice}</DockNote>
            ) : (
              glow === null &&
              waited && (
                <DockNote>
                  <Notice variant="connection">{t("site.connecting")}</Notice>
                </DockNote>
              )
            )}
            <DockHead name={name} />
            <div className={styles.glow}>
              <GlowMark siteName={name} glow={glow} connected={connected} size="s" />
            </div>
            {answers.failed && (
              <DockNote>
                <Notice variant="error">{t("talk.play_failed")}</Notice>
              </DockNote>
            )}
            {answered ? (
              <DockLog you={answered.q}>{answered.a}</DockLog>
            ) : (
              <DockLog quiet live>
                {line}
              </DockLog>
            )}
            {main === "talk" && <DockQuestions questions={questions} playing={answers.playing} onTap={(id) => answers.ask(questions.find((q) => q.id === id)!)} />}
            <DockControls
              right={main === "talk" && <SideButton icon="keyboard" label={t("talk.type")} onClick={() => talk(true)} />}
              left={
                side === "ar" ? (
                  <SideButton icon="years" label={t("site.ar")} onClick={() => openCamera("ar")} />
                ) : (
                  side && <SideButton icon="book" label={t("site.about")} onClick={act.about} />
                )
              }
            >
              <RoundControl dock state="idle" icon={MAIN[main].icon} label={t(MAIN[main].label)} onTap={act[main]} />
            </DockControls>
            {lamp && (
              <LampCall
                lamps={live.lamps}
                mood={lampMood(talked || answered !== null, site.id)}
                onClick={() => {
                  answers.stop();
                  if (lamp === "raise") openMotion("lamp");
                  else setSheet("lamps");
                }}
              />
            )}
            <DockTray items={tray} />
          </>
        )}
      </Dock>
      {sheet === "about" && <AboutSheet site={site} onClose={() => setSheet(null)} />}
      {sheet === "lamps" && (
        <LampsSheet
          lamps={live.lamps}
          connected={connected}
          go={remote ? undefined : { label: t("city.walk"), onGo: walk }}
          onMoment={playMoment}
          onClose={() => setSheet(null)}
        />
      )}
      {moment && <OwnFinale site={site} onEnd={() => setMoment(false)} />}
      {sheet === "window" && (
        <WindowSheet site={site} filled={panes.filled} glow={glow} connected={connected} onClose={() => setSheet(null)} onCatch={act.colours} />
      )}
      {view === "site" && <KeepPrompt siteId={site.id} />}
    </Screen>
  );
}

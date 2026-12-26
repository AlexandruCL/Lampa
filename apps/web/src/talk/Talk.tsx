import { ConversationProvider } from "@elevenlabs/react";
import { useEffect, useRef, useState, type ComponentProps, type FormEvent } from "react";
import { caughtClink, readingTone, windowChord } from "../audio/note";
import { Button, Notice, RoundControl } from "../components";
import { DockControls, DockHead, SideButton } from "../dock/Dock";
import type { LatLng } from "../geo/geo";
import { siteName, t } from "../i18n/t";
import { ColourLens } from "../phone/ColourLens";
import type { WindowPanes } from "../phone/panes";
import { openRearCamera, type CameraResult } from "../sensors/camera";
import type { PhoneSite } from "../sites/sites";
import { Captions } from "./Captions";
import { visitorLang } from "./lang";
import { GATE_CLOSED, GATE_OPEN, micOn, stepGate, type GateEvent } from "./micGate";
import { questionsFor, type Question } from "./questions";
import styles from "./Talk.module.css";
import { LENS_CLOSED, caughtLine } from "./tools";
import { useAnswers } from "./useAnswers";
import { useLiveTalk, type HandOffs } from "./useLiveTalk";

type Props = {
  site: PhoneSite;
  demo: boolean;
  remote: boolean;
  mic: Promise<"granted" | "denied">;
  /** Opened from "Type instead": the keyboard is up and the microphone stays closed. */
  typing?: boolean;
  onBack: () => void;
  /** Tapped when live talk is resting; by default the questions of the place. */
  questions?: Question[];
  /** Where the visitor stands, for the city's next place. */
  here?: LatLng | null;
  panes: WindowPanes;
  addPane: (pane: { windowId: string; slot: number; hex: string }) => void;
} & HandOffs;

/** Call inside the tap, before any await (iOS). The SDK opens its own stream, so this one stops at once. */
export function askForMic(): Promise<"granted" | "denied"> {
  const media = navigator.mediaDevices;
  if (!media?.getUserMedia) return Promise.resolve("denied");
  return media.getUserMedia({ audio: true }).then(
    (s) => {
      s.getTracks().forEach((track) => track.stop());
      return "granted" as const;
    },
    () => "denied" as const,
  );
}

/** DESIGN 7.3, inside the dock. The only place the conversation SDK is rendered. */
export function Talk(props: Props) {
  return (
    <ConversationProvider>
      <TalkDock {...props} />
    </ConversationProvider>
  );
}

function TalkDock({ site, demo, remote, mic, typing: typeFirst = false, onBack, questions: given, here, panes, addPane, onEcho, onNextSite }: Props) {
  const [lang] = useState(() => visitorLang(navigator.language));
  const talk = useLiveTalk(site, lang, mic, { onEcho, onNextSite }, here);
  const { conversation, mode } = talk;
  const [gate, setGate] = useState(typeFirst ? GATE_CLOSED : GATE_OPEN);
  const [typing, setTyping] = useState(typeFirst);
  const [camera, setCamera] = useState<Promise<CameraResult> | null>(null);
  const live = mode === "live";
  const speaking = live && conversation.isSpeaking;
  const hears = live && !camera && micOn(gate, speaking);
  const step = (e: GateEvent) => setGate((g) => stepGate(g, e));

  useEffect(() => {
    if (live) conversation.setMuted(!hears);
  }, [live, hears]); // eslint-disable-line react-hooks/exhaustive-deps

  const spoke = useRef(false);
  useEffect(() => {
    if (spoke.current && !speaking) step({ type: "spoke" });
    spoke.current = speaking;
  }, [speaking]);

  const state = !live ? "connecting" : hears ? "listening" : speaking ? "speaking" : "idle";
  const label = t(({ connecting: "talk.connecting", listening: "talk.listening", speaking: "talk.interrupt", idle: "talk.tap" } as const)[state]);

  const leave = () => {
    conversation.endSession();
    onBack();
  };

  const [questions] = useState(() => given ?? questionsFor(site.id, lang));
  const answers = useAnswers(lang, (q) => talk.addLines([{ role: "user", text: q.q }, { role: "agent", text: q.a }]));
  const resting = mode === "fallback" || mode === "timeup";
  const name = siteName(site);

  return (
    <>
      <div className={styles.tint} style={{ backgroundColor: talk.light?.hex, opacity: talk.light?.alpha ?? 0 }} aria-hidden="true" />
      <DockHead name={name} />
      <Captions name={name} lines={talk.lines} timeUp={talk.timeUp} tapToAsk={resting} connecting={mode === "connecting"} />
      {live && talk.catchWaiting && !camera && (
        <div className={styles.actions}>
          <Button
            variant="primary"
            size="l"
            block
            onClick={() => setCamera(openRearCamera())} // inside the tap: iOS needs it before any await
          >
            {t("site.catch")}
          </Button>
        </div>
      )}
      {resting && (
        <TapToAsk
          questions={questions}
          notice={mode === "fallback" ? talk.notice : null}
          playing={answers.playing}
          failed={answers.failed}
          onTap={answers.ask}
        />
      )}
      {!resting && typing && <TypeRow ready={live} onSend={(text) => talk.sendText(text)} />}
      {resting ? (
        <div className={styles.actions}>
          <Button variant="quiet" block onClick={leave}>
            {t("talk.end")}
          </Button>
        </div>
      ) : (
        <DockControls
          left={<SideButton icon="close" label={t("talk.end")} onClick={leave} />}
          right={
            <SideButton
              icon="keyboard"
              label={t("talk.type")}
              expanded={typing}
              onClick={() => {
                if (!typing) step({ type: "typing" });
                setTyping(!typing);
              }}
            />
          }
        >
          <TalkControl
            state={state}
            label={label}
            getLevel={conversation.getInputVolume}
            onPress={() => {
              if (live) step({ type: "press", at: performance.now(), speaking }); // connecting: holding does nothing
            }}
            onRelease={() => step({ type: "release", at: performance.now() })}
          />
        </DockControls>
      )}
      {camera && (
        <ColourLens
          site={site}
          remote={remote}
          demo={demo}
          camera={camera}
          onReading={readingTone}
          // the lens stays open on a catch; Back closes it and settles only a call still waiting
          onCaught={(reading) => {
            caughtClink(reading);
            talk.settleCatch(caughtLine(reading.hex));
          }}
          onComplete={() => windowChord(panes.filled)}
          onBack={() => {
            talk.settleCatch(LENS_CLOSED);
            setCamera(null);
          }}
          panes={panes}
          addPane={addPane}
        />
      )}
    </>
  );
}

/** A question for the live conversation from the keyboard. */
export function TypeRow({ ready, onSend }: { ready: boolean; onSend: (text: string) => void }) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus({ preventScroll: true }), []);
  const send = (e: FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !ready) return;
    onSend(clean);
    setText("");
  };
  return (
    <form className={styles.type} onSubmit={send}>
      <input
        ref={input}
        className={styles.input}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={300}
        autoComplete="off"
        enterKeyHint="send"
        aria-label={t("talk.type_label")}
        placeholder={t("talk.type_label")}
      />
      <Button variant="secondary" type="submit" disabled={!ready || !text.trim()}>
        {t("talk.ask")}
      </Button>
    </form>
  );
}

/** DESIGN 7.3 fallback and time-up: one button per question; `notice` is null at time-up. */
export function TapToAsk({
  questions,
  notice,
  playing,
  failed,
  onTap,
}: {
  questions: Question[];
  notice: "resting" | "mic_off" | null;
  playing: string | null;
  failed: boolean;
  onTap: (q: Question) => void;
}) {
  const key = notice && (`talk.${notice}${questions.length === 0 ? "_none" : ""}` as const);
  return (
    <div className={styles.questions}>
      {key && <Notice variant={notice === "resting" ? "info" : "error"}>{t(key)}</Notice>}
      {failed && <Notice variant="error">{t("talk.play_failed")}</Notice>}
      {questions.map((q) => (
        <Button key={q.id} variant="secondary" size="l" block icon={playing === q.id ? "pause" : "play"} onClick={() => onTap(q)}>
          {playing === q.id ? t("talk.playing") : q.q}
        </Button>
      ))}
    </div>
  );
}

/** The lamp with the mic level read once per animation frame while listening; a leaf so Captions do not re-render each frame. */
function TalkControl({ getLevel, ...props }: ComponentProps<typeof RoundControl> & { getLevel: () => number }) {
  const [level, setLevel] = useState(0);
  const get = useRef(getLevel);
  get.current = getLevel;
  useEffect(() => {
    if (props.state !== "listening") return;
    let id = requestAnimationFrame(function tick() {
      setLevel(get.current());
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [props.state]);
  return <RoundControl dock {...props} level={level} />;
}

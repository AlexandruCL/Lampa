import { useCallback, useEffect, useRef, useState } from "react";
import type { AgentLang } from "@lampa/shared";
import { stopClip } from "../audio/clip";
import type { Question } from "./questions";
import { speak, stopSpeaking } from "./speak";
import { playDuckedClip } from "./useLiveTalk";

/** Tapped questions: one answer at a time, its recording or, without one, the browser's voice. */
export function useAnswers(lang: AgentLang, onAnswer?: (q: Question) => void) {
  const [playing, setPlaying] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // `turn` drops the results of a stopped answer (a cancel resolves speak "failed")
  const turn = useRef(0);

  const stop = useCallback(() => {
    turn.current++;
    stopClip();
    stopSpeaking();
    setPlaying(null);
  }, []);
  useEffect(
    () => () => {
      turn.current++;
      stopClip();
      stopSpeaking();
    },
    [],
  );

  const ask = (q: Question) => {
    const again = playing === q.id;
    stop();
    setFailed(false);
    if (again) return;
    const t = turn.current;
    setPlaying(q.id);
    onAnswer?.(q);
    const done = (end: "ended" | "stopped" | "failed") => {
      if (turn.current !== t) return;
      setPlaying(null);
      setFailed(end === "failed");
    };
    // no file: speak inside the tap, iOS wants a gesture for the browser voice
    const voice = () => void speak(q.a, q.lang ?? lang).then(done);
    if (!q.file) return voice();
    void playDuckedClip(q.file, true).then((end) => (end === "failed" && turn.current === t ? voice() : done(end)));
  };

  return { playing, failed, ask, stop };
}

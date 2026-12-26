import { useEffect, useRef, useState } from "react";
import { openRearCamera, stopCamera, type CameraResult } from "./camera";

export type CameraState = "starting" | "live" | "stopped" | "denied" | "unavailable";

/** The rear camera of one view, opened inside the tap that opened the view. It stops when the view closes or the page is hidden. */
export function useRearCamera(camera: Promise<CameraResult>) {
  const [cam, setCam] = useState(camera);
  const [result, setResult] = useState<CameraResult | null>(null);
  const [stopped, setStopped] = useState(false);
  const [hasData, setHasData] = useState(false);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => {
    let live = true;
    cam.then((r) => {
      if (!live) {
        // left before the camera answered
        if (r.status === "ready") stopCamera(r.stream);
        return;
      }
      stream.current = r.status === "ready" ? r.stream : null;
      setResult(r);
    });
    return () => {
      live = false;
      if (stream.current) stopCamera(stream.current);
      stream.current = null;
    };
  }, [cam]);

  useEffect(() => {
    const onVis = () => {
      if (!document.hidden || !stream.current) return;
      stopCamera(stream.current);
      stream.current = null;
      setStopped(true);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const on = result?.status === "ready" && !stopped;
  useEffect(() => {
    if (video && result?.status === "ready" && !stopped) video.srcObject = result.stream;
  }, [video, result, stopped]);

  const state: CameraState = stopped ? "stopped" : result === null ? "starting" : result.status !== "ready" ? result.status : hasData ? "live" : "starting";
  return {
    state,
    /** Show the video element. */
    on,
    video,
    /** For the video element. */
    props: { ref: setVideo, autoPlay: true, muted: true, playsInline: true, onLoadedData: () => setHasData(true) },
    /** Call inside a tap. */
    retry: () => {
      setResult(null);
      setStopped(false);
      setHasData(false);
      setCam(openRearCamera());
    },
  };
}

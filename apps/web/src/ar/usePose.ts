import { useEffect, useRef, useState } from "react";
import { poseOf, type Pose } from "./anchor";

/** How the phone is held, as a ref so that turning it causes no render. `moves` is true once the phone reports it. */
export function usePose(): { pose: { current: Pose | null }; moves: boolean } {
  const pose = useRef<Pose | null>(null);
  const [moves, setMoves] = useState(false);
  useEffect(() => {
    const onTurn = (e: DeviceOrientationEvent) => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return; // a desktop sends one empty event
      pose.current = poseOf(e.alpha, e.beta, e.gamma);
      setMoves(true);
    };
    window.addEventListener("deviceorientation", onTurn);
    return () => window.removeEventListener("deviceorientation", onTurn);
  }, []);
  return { pose, moves };
}

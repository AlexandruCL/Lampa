/** A press this long is hold to talk: the microphone closes when the finger leaves. A shorter one is a tap. */
export const HOLD_TO_TALK_MS = 400;

/**
 * Whether the visitor's microphone is open in a live conversation. One tap opens it and the talk then flows by itself:
 * it closes while the place speaks, so the place never hears its own voice, and opens again when it has finished.
 */
export type Gate = {
  /** The visitor wants to be heard. */
  open: boolean;
  /** Opened over the place's voice, to interrupt it. */
  barge: boolean;
  /** Set while the finger is down. */
  press: { at: number; opened: boolean } | null;
};

export const GATE_OPEN: Gate = { open: true, barge: false, press: null };
export const GATE_CLOSED: Gate = { open: false, barge: false, press: null };

export const micOn = (g: Gate, speaking: boolean): boolean => g.open && (!speaking || g.barge);

export type GateEvent = { type: "press"; at: number; speaking: boolean } | { type: "release"; at: number } | { type: "spoke" } | { type: "typing" };

export function stepGate(g: Gate, e: GateEvent): Gate {
  switch (e.type) {
    case "press": {
      if (g.press) return g;
      const opened = !micOn(g, e.speaking);
      return { open: true, barge: opened ? e.speaking : g.barge, press: { at: e.at, opened } };
    }
    case "release": {
      if (!g.press) return g;
      const held = e.at - g.press.at >= HOLD_TO_TALK_MS;
      // held: talked while holding, so letting go ends the turn; a tap on an open microphone closes it
      return held || !g.press.opened ? GATE_CLOSED : { ...g, press: null };
    }
    case "spoke": // the place has finished: an interruption is over
      return g.barge ? { ...g, barge: false } : g;
    case "typing":
      return GATE_CLOSED;
  }
}

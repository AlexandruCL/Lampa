import { LAMP_TARGET, type LampsMessage } from "@lampa/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { LampCall, lampMood } from "./LampCall";
import { LampField, lightingOrder } from "./LampField";
import { LampsSheet } from "./LampsSheet";
import { lastLampSent } from "./useLampEvents";

const noop = () => {};
const lamps: LampsMessage = { litToday: 214, target: LAMP_TARGET, sites: [] };

describe("the call to light a lamp of 1884", () => {
  beforeEach(() => lastLampSent.clear());

  it("invites, then insists once the place has been heard, then thanks", () => {
    expect(lampMood(false, "mx")).toBe("light");
    expect(lampMood(true, "mx")).toBe("now");
    lastLampSent.set("mx", 1);
    expect(lampMood(true, "mx")).toBe("again");
    expect(lampMood(true, "unirii")).toBe("now"); // every place has its own lamp
    expect(lampMood(false)).toBe("again"); // the city counts any of them
  });

  it("carries today's count, in both languages", () => {
    expect(renderToStaticMarkup(<LampCall lamps={lamps} mood="light" onClick={noop} />)).toMatch(/Light a lamp of 1884.*214 of 731 lit again today/s);
    expect(renderToStaticMarkup(<LampCall lamps={lamps} mood="now" onClick={noop} lang="ro" />)).toMatch(/Acum aprinde-ți lampa din 1884.*214 din 731/s);
    expect(renderToStaticMarkup(<LampCall lamps={null} mood="light" onClick={noop} />)).toContain("731 lamps to light again");
  });
});

describe("the field of lamps", () => {
  it("shows all 731, the lit ones in amber", () => {
    const html = renderToStaticMarkup(<LampField lit={214} />);
    const paths = [...html.matchAll(/ d="([^"]*)"/g)].map((m) => (m[1]!.match(/M/g) ?? []).length);
    expect(paths).toEqual([LAMP_TARGET - 214, 214, 214]);
  });

  it("lights every lamp once, always in the same order", () => {
    const order = lightingOrder(LAMP_TARGET);
    expect(new Set(order).size).toBe(LAMP_TARGET);
    expect(order).toEqual(lightingOrder(LAMP_TARGET));
  });
});

describe("the story of the lamps", () => {
  const sheet = (go?: { label: string; onGo: () => void }) => renderToStaticMarkup(<LampsSheet lamps={lamps} connected go={go} onMoment={noop} onClose={noop} />);

  it("tells it, and leads to a place with a lamp", () => {
    expect(sheet({ label: "Walk to Piața Unirii and light one", onGo: noop })).toMatch(/12 November 1884.*Walk to Piața Unirii.*See and hear the 1884 moment/s);
  });
  it("has no walk on a remote visit", () => expect(sheet()).not.toContain("Walk"));
});

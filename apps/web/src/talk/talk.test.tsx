import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { shownImage } from "./Archive";
import { Captions } from "./Captions";
import type { Question } from "./questions";
import { TapToAsk } from "./Talk";

const count = (s: string, part: string) => s.split(part).length - 1;

const questions: Question[] = [
  { id: "q1", q: "Who built you?", a: "Builders.", file: "unirii/answer-q1-en.mp3" },
  { id: "q2", q: "What did you see?", a: "Trams.", file: null },
  { id: "q3", q: "Why the colours?", a: "Glass.", file: null },
];
const noop = () => {};

describe("TapToAsk", () => {
  it("fallback shows one button per question", () => {
    const out = renderToStaticMarkup(<TapToAsk questions={questions} notice="resting" playing="q2" failed={false} onTap={noop} />);
    expect(count(out, "<button")).toBe(3);
    expect(out).toContain("Live conversation is resting. Tap a question.");
    expect(out).toContain("Who built you?");
    expect(out).toContain("Playing");
    expect(out).not.toContain("What did you see?");
    expect(out).not.toContain("disabled");
  });

  it("fallback with no questions shows the resting line with try again", () => {
    const out = renderToStaticMarkup(<TapToAsk questions={[]} notice="resting" playing={null} failed={false} onTap={noop} />);
    expect(out).toContain("Live conversation is resting. Try again in a few minutes.");
    expect(out).not.toContain("Tap a question");
    expect(out).not.toContain("<button");
  });

  it("mic off shows the microphone notice", () => {
    const out = renderToStaticMarkup(<TapToAsk questions={questions} notice="mic_off" playing={null} failed={false} onTap={noop} />);
    expect(out).toContain("The microphone is off, so the monument cannot hear you.");
    expect(out).toContain('role="alert"');
    expect(count(out, "<button")).toBe(3);
  });

  it("mic off with no questions shows the allow-microphone notice", () => {
    const out = renderToStaticMarkup(<TapToAsk questions={[]} notice="mic_off" playing={null} failed={false} onTap={noop} />);
    expect(out).toContain(
      "The microphone is off, so the monument cannot hear you. Allow the microphone in your browser settings, then try again.",
    );
    expect(out).toContain('role="alert"');
    expect(out).not.toContain("resting");
    expect(out).not.toContain("<button");
  });
});

describe("Captions", () => {
  it("shows the empty state with the site name", () => {
    const out = renderToStaticMarkup(<Captions name="Piața Unirii" lines={[]} timeUp={false} tapToAsk={false} />);
    expect(out).toContain("Piața Unirii is listening. Ask anything.");
  });

  it("says that the place is waking while the session connects", () => {
    const out = renderToStaticMarkup(<Captions name="Piața Unirii" lines={[]} timeUp={false} tapToAsk={false} connecting />);
    expect(out).toContain("Piața Unirii is waking up to talk to you.");
  });

  it("fallback and timeup show the tap-a-question empty state", () => {
    for (const timeUp of [false, true]) {
      const out = renderToStaticMarkup(<Captions name="Piața Unirii" lines={[]} timeUp={timeUp} tapToAsk />);
      expect(out).toContain("Tap a question to hear the answer.");
      expect(out).not.toContain("is listening");
    }
  });

  it("labels the visitor once and the AI voice once", () => {
    const out = renderToStaticMarkup(
      <Captions
        name="Piața Unirii"
        lines={[
          { key: "agent-1", role: "agent", text: "The square remembers the trams." },
          { key: "user-2", role: "user", text: "When did the trams come?" },
        ]}
        timeUp={false}
        tapToAsk={false}
      />,
    );
    expect(count(out, ">You<")).toBe(1);
    expect(count(out, "AI voice")).toBe(1);
    expect(out).not.toContain("is listening");
  });

  it("is a labelled region, not a live region", () => {
    const out = renderToStaticMarkup(<Captions name="Piața Unirii" lines={[]} timeUp={false} tapToAsk={false} />);
    expect(out).toContain('aria-label="Captions"');
    expect(out).not.toContain("aria-live");
  });
});

describe("archive image card", () => {
  const image = { id: "tram-1910", file: "unirii/tram.jpg", alt: { en: "A tram", ro: "Un tramvai" }, credit: "City archive", year: "1910" };

  it("Captions show the image with its alt text in the visitor's language and the credit", () => {
    const out = renderToStaticMarkup(
      <Captions name="Piața Unirii" lines={[{ key: "image-0", role: "image", image: shownImage(image, "ro") }]} timeUp={false} tapToAsk={false} />,
    );
    expect(out).toContain('src="/archive/unirii/tram.jpg"');
    expect(out).toContain('alt="Un tramvai"');
    expect(out).toContain("City archive");
    expect(count(out, "<button")).toBe(1);
    expect(out).not.toContain("is listening");
  });

  it("the alt text falls back to English", () => expect(shownImage(image, "hu").alt).toBe("A tram"));
});

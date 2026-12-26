import { describe, expect, it } from "vitest";
import { parseFacts, parseSources } from "./facts";

describe("parseSources", () => {
  it("names each link", () => {
    expect(parseSources("Digi24, https://www.digi24.ro/a-1; Wikipedia, Timișoara, https://en.wikipedia.org/wiki/T")).toEqual([
      { name: "Digi24", url: "https://www.digi24.ro/a-1" },
      { name: "Wikipedia, Timișoara", url: "https://en.wikipedia.org/wiki/T" },
    ]);
  });

  it("a bare link is named by its host, and words without a link stay words", () => {
    expect(parseSources("https://www.agerpres.ro/x")).toEqual([{ name: "agerpres.ro", url: "https://www.agerpres.ro/x" }]);
    expect(parseSources("Told by a neighbour")).toEqual([{ name: "Told by a neighbour", url: null }]);
    expect(parseSources("")).toEqual([]);
  });

  it("only https becomes a link", () => expect(parseSources("Bad, javascript:alert(1)")[0]!.url).toBeNull());
});

describe("parseFacts", () => {
  it("leaves out what is not a fact", () => {
    expect(parseFacts([{ text: "Kept.", source: "A, https://a.ro" }, { source: "no text" }, "loose", null])).toEqual([
      { text: "Kept.", sources: [{ name: "A", url: "https://a.ro" }] },
    ]);
  });
});

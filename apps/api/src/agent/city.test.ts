import { AgentLang } from "@lampa/shared";
import { describe, expect, it } from "vitest";
import type { Db } from "../seam.js";
import { CITY_SITES_SQL, makeGetCityPersona } from "./city.js";

// Made-up test text only.
const persona = (over: Record<string, unknown> = {}) => ({
  name: { en: "Old Pump" },
  voice: "voice_pump",
  traits: "dry",
  first_message: { en: "Who knocks?" },
  cathedral_line: { en: "Test line in English.", ro: "Linie de test." },
  ...over,
});
const bastion = { id: "bastion", name: { en: "Test Wall", ro: "Zidul" }, persona: persona(), facts: [{ text: "The wall is thick.", source: "Test Survey" }] };
const mx = { id: "mx", name: { en: "Test Depot" }, persona: persona({ voice: "voice_depot" }), facts: [{ text: "Lamps lived here.", source: "Test Archive" }, { text: "no source" }] };

const ask = (rows: unknown[], lang: AgentLang = "en") => {
  const calls: string[] = [];
  const db: Db = { query: async (text) => (calls.push(text), { rows, rowCount: rows.length }) };
  return makeGetCityPersona(db)(lang).then((p) => ({ p, calls }));
};

describe("the voice of the city", () => {
  it("knows the facts of every place that speaks, each under its name", async () => {
    const { p, calls } = await ask([bastion, mx]);
    expect(calls).toEqual([CITY_SITES_SQL]);
    expect(p!.prompt).toContain("Your knowledge base:\nTest Wall:\n- The wall is thick. (source: Test Survey)\nTest Depot:\n- Lamps lived here. (source: Test Archive)\n\n");
  });

  it("leaves the memorial out of the places it asks for", () => expect(CITY_SITES_SQL).toContain("NOT is_memorial"));

  it("speaks with the voice of the MX, or with the first place that has one", async () => {
    expect((await ask([bastion, mx])).p!.voiceId).toBe("voice_depot");
    expect((await ask([bastion])).p!.voiceId).toBe("voice_pump");
  });

  it("speaks the visitor's language and has a first message in each", async () => {
    const ro = (await ask([bastion], "ro")).p!;
    expect(ro.prompt).toContain("Speak Romanian.");
    expect(ro.prompt).toContain("Zidul:");
    expect(ro.prompt.endsWith("say only this: Linie de test.")).toBe(true);
    const first = await Promise.all(AgentLang.options.map(async (l) => (await ask([mx], l)).p!.firstMessage));
    expect(new Set(first).size).toBe(AgentLang.options.length);
  });

  it("keeps only the variables the session fills", async () => {
    const vars = new Set((await ask([mx])).p!.prompt.match(/\{\{\w+\}\}/g));
    expect([...vars].sort()).toEqual(["{{lamps_lit_today}}", "{{local_time}}"]);
  });

  it("is silent when no place has a full persona", async () => {
    expect((await ask([])).p).toBeNull();
    expect((await ask([{ ...mx, persona: persona({ voice: "" }) }])).p).toBeNull();
  });
});

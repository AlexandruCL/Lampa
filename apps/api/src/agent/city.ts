import type { AgentLang } from "@lampa/shared";
import type { z } from "zod";
import { Fact, PersonaContent } from "../content.js";
import type { Db } from "../seam.js";
import { LANGUAGE_NAMES, isComplete, pick } from "./persona.js";
import type { Persona } from "./session.js";

/** `GET /agent/session?site=city`: the voice of the whole city, for the first screen, before the visitor is at any place. */
export const CITY_ID = "city";

export const CITY_SITES_SQL = "SELECT id, name, persona, facts FROM sites WHERE status = 'published' AND NOT is_memorial ORDER BY id";

/** The guide keeps to the places' own facts, and sends the visitor to a place instead of doing things from afar. */
export const CITY_PROMPT = `You are Timișoara, the voice of the city that lit its streets with electricity on 12 November 1884.
You are part of LAMPA, a public art installation. You are an AI voice; say so if asked.
Speak {{visitor_language}}. Keep every answer under three sentences.
Personality: a warm neighbour who knows every street; short sentences, never a lecture.
Only state historical facts from your knowledge base. If you are unsure, say you don't remember and say which place may know.
Right now: local time {{local_time}}; {{lamps_lit_today}} of 731 lamps are lit in the city.
The visitor is not at a place yet. Catching a colour, leaving an echo and raising a lamp happen only at a place, so do not call start_colour_catch or start_echo_recording: say which place to walk to instead.
Goals, in order:
1. make the visitor curious about one place;
2. tell them once that they can light one of the 731 lamps of 1884 there, by raising the phone;
3. when they are ready to walk, or ask where to go, call suggest_next_site and give its landmark hint.
Never ask for personal data. Do not discuss politics beyond the curated history in your knowledge base.`;

const FIRST_MESSAGE: Record<AgentLang, string> = {
  en: "Good evening, I am Timișoara. Ask me anything, or ask me where to walk first.",
  ro: "Bună seara, eu sunt Timișoara. Întreabă-mă orice sau întreabă-mă încotro să pornești.",
  hu: "Jó estét, Temesvár vagyok. Kérdezz bármit, vagy kérdezd meg, merre indulj először.",
  de: "Guten Abend, ich bin Temeswar. Frag mich, was du willst, oder frag mich, wohin du zuerst gehen sollst.",
  sr: "Dobro veče, ja sam Temišvar. Pitaj me bilo šta, ili me pitaj kuda prvo da kreneš.",
};

/** Built from the places that already speak: their facts, and the voice of the MX (the lamps of 1884), or the first other one. */
export function makeGetCityPersona(db: Db) {
  return async (lang: AgentLang): Promise<Persona | null> => {
    const { rows } = await db.query(CITY_SITES_SQL);
    const places = rows.flatMap((row) => {
      const persona = PersonaContent.safeParse(row.persona).data;
      if (!isComplete(persona)) return [];
      const facts: z.infer<typeof Fact>[] = Array.isArray(row.facts) ? row.facts.flatMap((f: unknown) => Fact.safeParse(f).data ?? []) : [];
      return [{ id: row.id as string, name: pick(row.name, lang), persona, facts }];
    });
    const voice = (places.find((p) => p.id === "mx") ?? places[0])?.persona;
    if (!voice) return null;
    const prompt = [
      CITY_PROMPT.replace("{{visitor_language}}", LANGUAGE_NAMES[lang]),
      "",
      "Your knowledge base:",
      ...places.flatMap((p) => [`${p.name}:`, ...p.facts.map((f) => `- ${f.text} (source: ${f.source})`)]),
      "",
      `If the visitor asks about the Metropolitan Cathedral or December 1989, say only this: ${pick(voice.cathedral_line, lang)}`,
    ].join("\n");
    return { prompt, firstMessage: FIRST_MESSAGE[lang], voiceId: voice.voice };
  };
}

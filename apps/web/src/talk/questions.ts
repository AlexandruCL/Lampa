import type { AgentLang } from "@lampa/shared";
import { API_URL } from "../api/client";
import { type Clips, clips } from "../audio/clips";
import { siteSound } from "../audio/siteSound";

/** `lang` is set when the text is in the page's language and not in the voice's. */
export type Question = { id: string; q: string; a: string; file: string | null; lang?: AgentLang };

/** The site's tap-to-ask questions in file order, each string in `lang` else English; entries with no text are left out. */
export function questionsFor(siteId: string, lang: AgentLang, c: Clips = clips): Question[] {
  const site = c.sites[siteId];
  if (!site) return [];
  return site.tapToAsk.flatMap(({ id, q, a }) => {
    const qText = q[lang] || q.en;
    const aText = a[lang] || a.en;
    if (!qText || !aText) return [];
    const files = site.answers[id];
    return [{ id, q: qText, a: aText, file: files?.[lang] || files?.en || null }];
  });
}

/**
 * The greeting clip in `lang` only: it must match the session's language, so no English fallback.
 * A place added from /curate has no clips entry: its registered greeting in `lang`, as a full URL, by the same rule.
 */
export function greetingFor(siteId: string, lang: AgentLang, c: Clips = clips): string | null {
  const file = c.sites[siteId]?.greeting[lang];
  if (file) return file;
  const blob = siteSound(siteId)?.greeting[lang];
  return blob ? API_URL + blob : null;
}

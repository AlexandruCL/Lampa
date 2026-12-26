import { SiteDetail } from "@lampa/shared";
import { z } from "zod";
import { api } from "../api/client";

export type Source = { name: string; url: string | null };
export type Fact = { text: string; sources: Source[] };

const Raw = z.object({ text: z.string().min(1), source: z.string().default("") });

/** "Digi24, https://a; Wikipedia, Timișoara, https://b" as named links. A source without a link keeps its words. */
export function parseSources(source: string): Source[] {
  return source
    .split(/;\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const url = s.match(/https:\/\/\S+$/)?.[0] ?? null;
      const name = (url ? s.slice(0, -url.length) : s).replace(/[,\s]+$/, "");
      return { name: name || (url ? new URL(url).hostname.replace(/^www\./, "") : s), url };
    });
}

export const parseFacts = (facts: readonly unknown[]): Fact[] =>
  facts.flatMap((f) => {
    const p = Raw.safeParse(f);
    return p.success ? [{ text: p.data.text, sources: parseSources(p.data.source) }] : [];
  });

/** The sourced facts of a place, from the same record the voice speaks from. They are kept in English. */
export const fetchFacts = async (siteId: string): Promise<Fact[]> =>
  parseFacts((await api(`/sites/${encodeURIComponent(siteId)}?lang=en`, { schema: SiteDetail })).facts);

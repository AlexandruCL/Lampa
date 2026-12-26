import type { AgentLang } from "@lampa/shared";
import { LANG, siteName, t } from "../i18n/t";
import { formatDistance } from "../nav/format";
import type { Ranked } from "../nav/score";
import { questionsFor, type Question } from "../talk/questions";

/** A place farther away than this is not said in metres: the visitor is not in the city yet. */
const NEAR_M = 20_000;

/** What the city can be asked without a live voice: the lamps of 1884 as recorded for the MX, where to go, and what there is to do. */
export function cityQuestions(lang: AgentLang, next: Ranked | null): Question[] {
  const lamps = questionsFor("mx", lang).filter((q) => q.id === "lamps");
  const name = next && siteName(next.site);
  const near = next?.distanceM != null && next.distanceM < NEAR_M;
  return [
    ...lamps,
    ...(name
      ? [
          {
            id: "where",
            q: t("city.q_where"),
            a: near ? t("city.a_where", { name, distance: formatDistance(next.distanceM!) }) : t("city.a_where_far", { name }),
            file: null,
            lang: LANG,
          },
        ]
      : []),
    { id: "what", q: t("city.q_what"), a: t("city.a_what"), file: null, lang: LANG },
  ];
}

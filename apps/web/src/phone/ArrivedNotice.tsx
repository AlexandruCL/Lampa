import { Notice } from "../components";
import { siteName, t } from "../i18n/t";
import type { PhoneSite } from "../sites/sites";

/** The visitor is at a place, but in the middle of something, or has just stepped back from it. */
export function ArrivedNotice({ site, onOpen }: { site: PhoneSite; onOpen: (site: PhoneSite) => void }) {
  const name = siteName(site);
  return (
    <Notice variant="info" icon="here" action={{ label: t("place.open", { name }), onClick: () => onOpen(site) }}>
      {t("place.at", { name })}
    </Notice>
  );
}

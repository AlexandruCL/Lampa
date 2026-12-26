import { useMemo } from "react";
import { isBridge, type PhoneSite } from "../sites/sites";
import { CardStage } from "../stage/Card";
import { MapStage } from "../stage/MapStage";
import type { CardFace } from "../stage/table";
import { YearPicker } from "../stage/YearPicker";
import { firstPhoto, stagePhotos, yearLabels } from "./photos";

type Props = {
  site: PhoneSite;
  /** The photograph on the card; the one the place opens with when it is left out. */
  photo?: number;
  /** The years are buttons under the card. */
  onPhoto?: (i: number) => void;
  /** null: unknown, or a memorial, which never glows. */
  glow?: number | null;
  lamps?: number;
};

/** An open place: its photograph on its card, on the map of the city. */
export function PlaceStage({ site, photo = firstPhoto(site.id), onPhoto, glow = null, lamps = 0 }: Props) {
  const photos = stagePhotos(site.id, isBridge(site));
  const face = photos[photo];
  const faces = useMemo(() => new Map<string, CardFace>(face ? [[site.id, face]] : []), [site.id, face?.url]); // eslint-disable-line react-hooks/exhaustive-deps
  const glowHere = useMemo(() => (glow === null ? null : { [site.id]: glow }), [site.id, glow]);
  const years = onPhoto !== undefined && photos.length > 1;
  return (
    <>
      <MapStage at={site.id} site={site} faces={faces} glow={glowHere} lamps={lamps} years={years} fallback={<CardStage site={site} photo={face} years={years} />} />
      {years && <YearPicker labels={yearLabels(photos)} value={photo} onPick={onPhoto} />}
    </>
  );
}

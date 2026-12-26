export type SitePhoto = { file: string; /** Width by height, so that its card has its size before the file arrives. */ ratio: number; year: string; caption: { ro: string; en: string }; credit: string; /** The part shown over the live street, without the printed frame: left, top, right and bottom, 0 to 1. */ street?: readonly [number, number, number, number] };

const PD = "Wikimedia Commons, public domain";
const FORTEPAN_PD = "Fortepan / Wikimedia Commons, public domain";
const URBAN = "Fortepan / Urbán Tamás, CC BY-SA 3.0";

// shortcut: bundled sites only, files in public/photos/<siteId>/; move to the site record when console-added places need photos.
const PHOTOS: Record<string, SitePhoto[]> = {
  mx: [
    { file: "1900-tram-a.jpg", ratio: 1.615, year: "c. 1900", caption: { ro: "Tramvai electric de tip A", en: "A type A electric tram" }, credit: PD, street: [0, 0.1, 1, 1] },
    { file: "1900-maria-stop.jpg", ratio: 1.569, year: "c. 1900", caption: { ro: "Stația de tramvai din Piața Maria", en: "The tram stop in Piața Maria" }, credit: PD },
  ],
  unirii: [
    { file: "1905-square.jpg", ratio: 1.165, year: "1905", caption: { ro: "Piața Unirii, pe atunci Losonczy tér", en: "Piața Unirii, then Losonczy tér" }, credit: "Fortepan / Bejczy Sándor, public domain" },
  ],
  // both theatre pictures are cut so that the building stands at the same spot in 1880 and in 1905
  victoriei: [
    { file: "1880-theatre.jpg", ratio: 1.456, year: "1880", caption: { ro: "Teatrul Franz Joseph, azi Opera", en: "The Franz Joseph Theatre, today the Opera" }, credit: "József Kossak / Gallica, public domain", street: [0.115, 0.14, 0.885, 0.8] },
    { file: "1905-theatre.jpg", ratio: 1.572, year: "c. 1905–1918", caption: { ro: "Teatrul, pe o carte poștală", en: "The theatre, on a postcard" }, credit: PD, street: [0.055, 0.14, 0.8, 0.835] },
    { file: "1920-corso.jpg", ratio: 1.6, year: "1920–1924", caption: { ro: "Corso, pe o carte poștală", en: "The Corso, on a postcard" }, credit: PD, street: [0, 0.08, 1, 1] },
  ],
  bastion: [
    { file: "1906-fortress.jpg", ratio: 1.515, year: "c. 1906", caption: { ro: "Zidurile cetății, cu bastioanele Eugen și Mercy", en: "The fortress walls, with the Eugen and Mercy bastions" }, credit: PD },
    { file: "1910-bega.jpg", ratio: 1.379, year: "1910", caption: { ro: "Canalul Bega", en: "The Bega canal" }, credit: FORTEPAN_PD },
    { file: "1915-wall.jpg", ratio: 1.325, year: "1915", caption: { ro: "Demolarea zidului cetății, la Poarta Transilvaniei", en: "The fortress wall being demolished, at the Transylvania Gate" }, credit: FORTEPAN_PD },
  ],
  cathedral: [
    { file: "1989-cathedral.jpg", ratio: 1.533, year: "1989", caption: { ro: "Piața și Catedrala, decembrie 1989", en: "The square and the Cathedral, December 1989" }, credit: URBAN },
    { file: "1989-square.jpg", ratio: 1.533, year: "1989", caption: { ro: "Soldați în piață, decembrie 1989", en: "Soldiers in the square, December 1989" }, credit: URBAN },
  ],
};

/** The site's historical photos (1 to 3), or none. */
export const photosFor = (siteId: string): SitePhoto[] => PHOTOS[siteId] ?? [];

export type StagePhoto = SitePhoto & { url: string };

/** The Bega in 1910, on the stage of the bridges: the archive has no photograph of a bridge yet. */
const BEGA: StagePhoto = { ...PHOTOS.bastion!.find((p) => p.file === "1910-bega.jpg")!, url: "/photos/bastion/1910-bega.jpg" };

/** The photographs that stand on the stage of a place, oldest first. */
export const stagePhotos = (siteId: string, bridge = false): StagePhoto[] =>
  bridge ? [BEGA] : photosFor(siteId).map((p) => ({ ...p, url: `/photos/${siteId}/${p.file}` }));

/** The photograph each place opens with: the one that shows the place best, not always the oldest. */
export const firstPhoto = (siteId: string): number => ({ victoriei: 1, bastion: 2 })[siteId] ?? 0;

/** How the street part of a photograph fills its box: the box's own ratio, and the picture's place in it. */
export function streetPart({ ratio, street = [0, 0, 1, 1] }: Pick<SitePhoto, "ratio" | "street">) {
  const [left, top, right, bottom] = street;
  const [w, h] = [right - left, bottom - top];
  return { ratio: (ratio * w) / h, width: `${100 / w}%`, height: `${100 / h}%`, left: `${0 - (100 * left) / w}%`, top: `${0 - (100 * top) / h}%` };
}

/** The first year named in a photo's date: "c. 1905–1918" is 1905. */
export const firstYear = (p: SitePhoto): string => p.year.match(/\d{4}/)?.[0] ?? p.year;

/** Short names for the year buttons; a second photograph of the same year is numbered. */
export function yearLabels(photos: readonly SitePhoto[]): string[] {
  const seen = new Map<string, number>();
  return photos.map((p) => {
    const y = firstYear(p);
    const n = (seen.get(y) ?? 0) + 1;
    seen.set(y, n);
    return n === 1 ? y : `${y} · ${n}`;
  });
}

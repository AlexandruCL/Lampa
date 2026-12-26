import { PAPER, RING_ROAD, RIVER, type Point } from "./plan";

// The paper of the table, drawn once on canvases: the map, the photographs on their boards, the postcards.
// Lengths are those of a printed card 1400 wide; `CARD_PX` is how many pixels of it are kept.
const CARD_W = 1400;
const CARD_PX = 1024;
const MARGIN = 52;
export const PHOTO_W = CARD_W - 2 * MARGIN;
const INK = "#2B1F0E";
const INK_2 = "#6A5536";
const LINE = "rgba(43,31,14,.55)";
const BOARD = "#E4D6BA";
const SHEET = "#E9DBBF";
const serif = (px: number) => `600 ${px}px Piazzolla, Georgia, serif`;

export type Paper = { canvas: HTMLCanvasElement; /** Size of the card in photograph widths. */ w: number; h: number };

// the same specks on every visit
let seed = 11;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function sheet(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return [c, c.getContext("2d")!];
}

/** Fibres, foxing and handled edges. */
function age(x: CanvasRenderingContext2D, w: number, h: number, spots: number) {
  for (let i = 0; i < (w * h) / 520; i++) {
    const a = rnd() * 6.3;
    const l = 2 + rnd() * 9;
    const px = rnd() * w;
    const py = rnd() * h;
    x.strokeStyle = rnd() < 0.5 ? "rgba(106,85,54,.09)" : "rgba(255,250,238,.10)";
    x.lineWidth = 0.6 + rnd();
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
    x.stroke();
  }
  for (let i = 0; i < spots; i++) {
    const r = (0.01 + rnd() * rnd() * 0.12) * w;
    const px = rnd() * w;
    const py = rnd() * h;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(122,86,44,${0.05 + rnd() * 0.09})`);
    g.addColorStop(1, "rgba(122,86,44,0)");
    x.fillStyle = g;
    x.fillRect(px - r, py - r, 2 * r, 2 * r);
  }
  const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.54);
  g.addColorStop(0, "rgba(90,60,28,0)");
  g.addColorStop(1, "rgba(70,44,18,.42)");
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
}

/** The map: the Bega washed in and engraved, the ring road, a ruled border. */
export function mapPaper(): HTMLCanvasElement {
  const k = 7;
  const [c, x] = sheet(PAPER.w * k, PAPER.h * k);
  const at = ([a, b]: Point): Point => [(a - PAPER.x + PAPER.w / 2) * k, (b - PAPER.z + PAPER.h / 2) * k];
  x.fillStyle = SHEET;
  x.fillRect(0, 0, c.width, c.height);
  const path = (pts: readonly Point[], off = 0) => {
    x.beginPath();
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)]!;
      const b = pts[Math.min(pts.length - 1, i + 1)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const q = at([p[0] + ((b[1] - a[1]) / l) * off, p[1] - ((b[0] - a[0]) / l) * off]);
      if (i) x.lineTo(...q);
      else x.moveTo(...q);
    });
  };
  const stroke = (style: string, width: number, pts: readonly Point[], off = 0) => {
    path(pts, off);
    x.strokeStyle = style;
    x.lineWidth = width;
    x.stroke();
  };
  x.lineJoin = x.lineCap = "round";
  x.strokeStyle = "rgba(106,85,54,.20)";
  x.lineWidth = 1.4;
  const rule = (x1: number, y1: number, x2: number, y2: number) => {
    x.beginPath();
    x.moveTo(x1, y1);
    x.lineTo(x2, y2);
    x.stroke();
  };
  for (let i = 1; i < 11; i++) rule((c.width * i) / 11, 60, (c.width * i) / 11, c.height - 60);
  for (let i = 1; i < 9; i++) rule(60, (c.height * i) / 9, c.width - 60, (c.height * i) / 9);
  stroke("rgba(74,123,176,.55)", 5.2 * k, RIVER);
  for (const o of [-2.6, 2.6]) stroke("rgba(43,31,14,.75)", 2.6, RIVER, o);
  for (const o of [-1.9, -1.1, 1.1, 1.9]) stroke("rgba(43,48,72,.32)", 1.3, RIVER, o);
  stroke("rgba(43,31,14,.7)", 2.1 * k, RING_ROAD);
  stroke(SHEET, 1.5 * k, RING_ROAD);
  x.strokeStyle = "rgba(43,31,14,.8)";
  x.lineWidth = 6;
  x.strokeRect(38, 38, c.width - 76, c.height - 76);
  x.lineWidth = 2;
  x.strokeRect(52, 52, c.width - 104, c.height - 104);
  const [bx, by] = at(RIVER[Math.floor(RIVER.length * 0.42)]!);
  x.fillStyle = "rgba(43,31,14,.85)";
  x.font = serif(58);
  x.textAlign = "center";
  x.fillText("Bega", bx + 20, by + 84);
  // © is required wherever the traced lines are shown
  x.font = '400 20px "Atkinson Hyperlegible Next", sans-serif';
  x.textAlign = "right";
  x.fillText("© OpenStreetMap contributors", c.width - 72, c.height - 72);
  age(x, c.width, c.height, 70);
  return c;
}

function blank(h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const k = CARD_PX / CARD_W;
  const [c, x] = sheet(CARD_PX, h * k);
  x.scale(k, k);
  x.fillStyle = BOARD;
  x.fillRect(0, 0, CARD_W, h);
  age(x, CARD_W, h, 16);
  return [c, x];
}

/** The largest of the sizes at which `text` is at most `max` wide. */
function fit(x: CanvasRenderingContext2D, text: string, max: number, from: number, to: number, font: (px: number) => string) {
  for (let px = from; px >= to; px -= 2) {
    x.font = font(px);
    if (x.measureText(text).width <= max) return;
  }
}

const FOOT = 150;

/** A cabinet card: the photograph on thick cream board, with its year and its source. */
export function cabinetCard(photo: { ratio: number; year: string; credit: string }, img: HTMLImageElement | null): Paper {
  const ph = PHOTO_W / photo.ratio;
  const h = MARGIN + ph + FOOT;
  const [canvas, x] = blank(h);
  if (img) {
    x.imageSmoothingQuality = "high";
    x.drawImage(img, MARGIN, MARGIN, PHOTO_W, ph);
  } else {
    x.fillStyle = INK_2;
    x.fillRect(MARGIN, MARGIN, PHOTO_W, ph);
  }
  x.strokeStyle = LINE;
  x.lineWidth = 2.5;
  x.strokeRect(MARGIN - 5, MARGIN - 5, PHOTO_W + 10, ph + 10);
  x.fillStyle = INK;
  x.font = serif(58);
  x.textAlign = "left";
  x.fillText(photo.year, MARGIN, MARGIN + ph + 84);
  const yearW = x.measureText(photo.year).width;
  x.textAlign = "right";
  x.fillStyle = INK_2;
  fit(x, photo.credit, PHOTO_W - yearW - 40, 34, 18, (px) => `400 ${px}px "Atkinson Hyperlegible Next", sans-serif`);
  x.fillText(photo.credit, CARD_W - MARGIN, MARGIN + ph + 78);
  return { canvas, w: CARD_W / PHOTO_W, h: h / PHOTO_W };
}

/** The back of an old postcard, addressed to a place that has not been reached yet. */
export function postcard(name: string, message: readonly string[]): Paper {
  const h = 1040;
  const [canvas, x] = blank(h);
  const ink = "#4A3A22";
  x.strokeStyle = LINE;
  x.lineWidth = 2.5;
  x.strokeRect(MARGIN - 5, MARGIN - 5, PHOTO_W + 10, h - 2 * MARGIN + 10);
  x.fillStyle = ink;
  x.textAlign = "center";
  x.font = serif(62);
  x.fillText("Carte poștală", CARD_W * 0.42, 158);
  const line = (...pts: [number, number][]) => {
    x.beginPath();
    pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
    x.stroke();
  };
  x.lineWidth = 3;
  line([CARD_W * 0.42, 210], [CARD_W * 0.42, h - 110]);
  // the stamp, with a street lamp of 1884
  const sx = CARD_W - MARGIN - 210;
  const sy = MARGIN + 34;
  x.strokeRect(sx, sy, 172, 214);
  x.lineWidth = 2;
  x.strokeRect(sx + 10, sy + 10, 152, 194);
  x.lineWidth = 6;
  x.lineCap = x.lineJoin = "round";
  line([sx + 86, sy + 172], [sx + 86, sy + 104]);
  line([sx + 58, sy + 172], [sx + 114, sy + 172]);
  line([sx + 66, sy + 98], [sx + 58, sy + 58], [sx + 86, sy + 38], [sx + 114, sy + 58], [sx + 106, sy + 98], [sx + 66, sy + 98]);
  const lx = CARD_W * 0.47;
  const lw = CARD_W - MARGIN - 40 - lx;
  x.lineWidth = 2.5;
  for (const y of [0.52, 0.68, 0.84]) line([lx, h * y], [lx + lw, h * y]);
  x.textAlign = "left";
  x.fillStyle = INK;
  fit(x, name, lw - 10, 78, 34, serif);
  x.fillText(name, lx + 5, h * 0.52 - 18);
  x.font = serif(58);
  x.fillText("Timișoara", lx + 5, h * 0.68 - 18);
  x.textAlign = "center";
  x.fillStyle = ink;
  message.forEach((m, i) => {
    fit(x, m, CARD_W * 0.32, 54, 30, serif);
    x.fillText(m, CARD_W * 0.225, h * 0.52 + (i - (message.length - 2) / 2) * 72);
  });
  return { canvas, w: CARD_W / PHOTO_W, h: h / PHOTO_W };
}

/** Breaks a short message into lines of about the same length. */
export function twoLines(text: string): string[] {
  const words = text.split(" ");
  if (words.length < 2) return [text];
  let best = [text];
  let width = Infinity;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const w = Math.max(...pair.map((p) => p.length));
    if (w < width) [best, width] = [pair, w];
  }
  return best;
}

/** A round light, from the middle outwards. */
export function lightSpot(stops: readonly [number, string][]): HTMLCanvasElement {
  const [c, x] = sheet(128, 128);
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, colour] of stops) g.addColorStop(at, colour);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return c;
}

import { pickColour } from "./picker";
import type { Reading } from "./reading";

/** The photograph is read at this width; the ring covers a SPOT x SPOT square of it. */
const WIDTH = 640;
const SPOT = 15;

/** The left and top of the square under the ring, kept inside the picture. `x` and `y` are 0 to 1. */
export function spotAt(x: number, y: number, width: number, height: number): { left: number; top: number } {
  const clamp = (v: number, max: number) => Math.min(Math.max(Math.round(v - SPOT / 2), 0), Math.max(0, max - SPOT));
  return { left: clamp(x * width, width), top: clamp(y * height, height) };
}

/** Reads the colour at a point of an old photograph, by the same rule as the camera lens. */
export function photoReader(img: HTMLImageElement): (x: number, y: number) => Reading | null {
  const canvas = document.createElement("canvas"); // never attached to the page
  canvas.width = WIDTH;
  canvas.height = Math.round((WIDTH * img.naturalHeight) / img.naturalWidth);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
  return (x, y) => {
    if (!ctx) return null;
    const { left, top } = spotAt(x, y, canvas.width, canvas.height);
    return pickColour(ctx.getImageData(left, top, SPOT, SPOT).data);
  };
}

/** Where the dock stands on the screen, so that the stage behind it can keep its subject in the free part. */
export type DockRect = { left: number; top: number; width: number; height: number };

let rect: DockRect | null = null;
const listeners = new Set<() => void>();

export const getDockRect = (): DockRect | null => rect;

export function setDockRect(next: DockRect | null): void {
  if (rect && next && rect.left === next.left && rect.top === next.top && rect.width === next.width && rect.height === next.height) return;
  rect = next;
  listeners.forEach((f) => f());
}

export function onDockRect(f: () => void): () => void {
  listeners.add(f);
  return () => void listeners.delete(f);
}

export type Free = { left: number; top: number; right: number; bottom: number };

/** The part of the screen the dock leaves free, as margins. A dock as tall as the screen stands beside the stage, any other one under it. */
export function freeMargins(dock: DockRect | null, screen: { width: number; height: number }, bar: number): Free {
  const none = { left: 0, top: bar, right: 0, bottom: 0 };
  if (!dock || !screen.width || !screen.height) return none;
  const beside = dock.width < screen.width * 0.7;
  if (beside) return { ...none, left: dock.left + dock.width };
  return { ...none, bottom: Math.max(0, screen.height - dock.top) };
}

export type IconName =
  | "back"
  | "next"
  | "close"
  | "play"
  | "pause"
  | "stop"
  | "mic"
  | "check"
  | "alert"
  | "headphones"
  | "keyboard"
  | "walk"
  | "here"
  | "lamp"
  | "window"
  | "echo"
  | "bell"
  | "brush"
  | "book"
  | "years"
  | "voice"
  | "river"
  | "sound"
  | "plus"
  | "minus";

const PATHS: Record<IconName, string> = {
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  close: "M6 6l12 12M18 6L6 18",
  play: "M8 5v14l11-7z",
  pause: "M7 5h3v14H7zM14 5h3v14h-3z",
  stop: "M7 7h10v10H7z",
  mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  check: "M5 12l5 5 9-10",
  alert: "M12 3l10 18H2zM12 10v5M12 18v.01",
  headphones: "M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H4zM17 15h3v5h-3z",
  keyboard: "M5 6h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM7 10h.01M11 10h.01M15 10h.01M8 14h8",
  walk: "M12 21s-6.5-5.9-6.5-11a6.5 6.5 0 0 1 13 0c0 5.1-6.5 11-6.5 11zM12 12.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z",
  here: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 3v3M12 18v3M3 12h3M18 12h3",
  lamp: "M8 20h8M12 20v-6M8 9.5L9.5 4h5L16 9.5 14.5 14h-5zM12 7v3",
  window: "M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 3.5V9M12 15v5.5M3.5 12H9M15 12h5.5",
  echo: "M4 5h16v11h-8l-5 4v-4H4zM8 10.5h.01M12 10.5h.01M16 10.5h.01",
  bell: "M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 21h4M12 3v2",
  brush: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
  book: "M12 6.5c-2.200-1.300-5-1.700-8-1.5v13c3-.2 5.800.2 8 1.5 2.200-1.300 5-1.700 8-1.5V5c-3-.2-5.800.2-8 1.5zM12 6.5v13",
  years: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 15.5l3-4 2 2.5 1.5-1.5 2 3z",
  voice: "M5 10v4M9 7v10M13 4v16M17 8v8M21 11v2",
  river: "M3 8c3-3 6 3 9 0s6 3 9 0M3 16c3-3 6 3 9 0s6 3 9 0",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  sound: "M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9.5a4 4 0 0 1 0 5M18 7a7.5 7.5 0 0 1 0 10",
};

const FILLED: ReadonlySet<IconName> = new Set(["play", "pause", "stop"]);

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  const filled = FILLED.has(name);
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      focusable="false"
      style={{ flex: "none" }}
      fill={filled ? "currentColor" : "none"}
      stroke={filled ? "none" : "currentColor"}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

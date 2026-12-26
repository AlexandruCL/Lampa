import { bridges, CandleMessage, GlowMessage, LampsMessage, PaneMessage, ScreenState, SocketMessage } from "@lampa/shared";
import { useEffect, useMemo, useState } from "react";
import { io } from "socket.io-client";
import { API_URL } from "../api/client";
import { addCityColour, averageGlow, cityFromWindows, emptyCity } from "./panes";

export type City = {
  /** Glow of every place; null until the first message. */
  glow: Record<string, number> | null;
  /** The mean glow of the five sites, without the bridges. */
  mean: number | null;
  connected: boolean;
  /** One window of colours from every site. */
  filled: (string | null)[];
  lamps: LampsMessage | null;
  /** The candles burning at the memorial, as lights only: no count of them is ever shown. */
  candles: string[];
};

/** The whole city, live. The room of the big screen is the only one that hears every site's colours and candles. */
export function useCity(): City {
  const [panes, setPanes] = useState(emptyCity);
  const [glow, setGlow] = useState<Record<string, number> | null>(null);
  const [lamps, setLamps] = useState<LampsMessage | null>(null);
  const [candles, setCandles] = useState<string[]>([]);
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const socket = io(`${API_URL}/live`, { query: { room: "screen" } });
    let live = true;
    socket.on("connect", () => {
      setConnected(true);
      // the socket only carries what happens from now on; a failed fetch leaves the city as it is
      void fetch(`${API_URL}/screen/state`)
        .then(async (res) => (res.status === 200 ? ScreenState.safeParse(await res.json()) : null))
        .then((state) => {
          if (!live || !state?.success) return;
          setPanes(cityFromWindows(state.data.windows));
          setCandles(state.data.candles.map((c) => c.id));
        })
        .catch(() => {});
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on(SocketMessage.enum.glow, (m: unknown) => {
      const g = GlowMessage.safeParse(m);
      if (g.success) setGlow(Object.fromEntries(g.data.sites.map((s) => [s.siteId, s.glow])));
    });
    socket.on(SocketMessage.enum.pane, (m: unknown) => {
      const p = PaneMessage.safeParse(m);
      // The Gallery holds remote colours and is not a site.
      if (p.success && p.data.siteId !== "gallery") setPanes((s) => addCityColour(s, p.data.hex));
    });
    socket.on(SocketMessage.enum.lamps, (m: unknown) => {
      const l = LampsMessage.safeParse(m);
      if (l.success) setLamps(l.data);
    });
    socket.on(SocketMessage.enum.candle, (m: unknown) => {
      const c = CandleMessage.safeParse(m);
      if (c.success) setCandles((ids) => (ids.includes(c.data.id) ? ids : [...ids, c.data.id]));
    });
    return () => {
      live = false;
      socket.close();
    };
  }, []);
  const mean = useMemo(() => glow && averageGlow(Object.entries(glow).flatMap(([id, g]) => (bridges.some((b) => b.id === id) ? [] : [g]))), [glow]);
  return { glow, mean, connected, filled: panes.filled, lamps, candles };
}

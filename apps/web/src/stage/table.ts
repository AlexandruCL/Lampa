import { LAMP_TARGET } from "@lampa/shared";
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Raycaster,
  RepeatWrapping,
  Scene,
  Shape,
  SpotLight,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
  type Object3D,
} from "three";
import type { Free } from "../dock/dockRect";
import type { LatLng } from "../geo/geo";
import type { StagePhoto } from "../phone/photos";
import { siteName, t } from "../i18n/t";
import { isBridge, type PhoneSite } from "../sites/sites";
import { cabinetCard, lightSpot, mapPaper, postcard, twoLines, type Paper } from "./paper";
import { candlePoint, lampPoints, onPaper, onTable, PAPER } from "./plan";

// The table of the redesign: archive photographs stand as cabinet cards on a paper map, in lamplight.
// It is a still picture that changes when a place is chosen; it draws a frame only when something has changed.

const FOV = 34;
const RAD = Math.PI / 180;
/** Width of a photograph on the table. */
const CARD = 36;
/** The cards lean back a little. */
const TILT = 7 * RAD;
const FLY_MS = 1100;
const REFIT_MS = 350;
const BRIDGE_R = 1.7;

type Pose = { x: number; y: number; z: number; az: number; el: number; r: number };
/** What stands on the card of a place: one of its photographs, a postcard that is still closed, or the postcard of an open place the archive has no photograph of. */
export type CardFace = StagePhoto | "closed" | "open";
/** Where a place is on the screen, in CSS pixels. */
export type Spot = { x: number; /** Half the width of the card. */ half: number; foot: number; top: number };

type Standing = {
  site: PhoneSite;
  bridge: boolean;
  x: number;
  z: number;
  group: Group;
  lean: Group;
  foot: Mesh;
  halo: Mesh<PlaneGeometry, MeshBasicMaterial>;
  pin: Mesh | null;
  card: Mesh<ExtrudeGeometry, Material[]> | null;
  face: string;
  w: number;
  h: number;
};

export interface Table {
  readonly canvas: HTMLCanvasElement;
  /** A view has stood here before, so the next one is reached by flying and not at once. */
  readonly shownBefore: boolean;
  /** Puts a place on the table; one that is already there is left alone. */
  add(site: PhoneSite): void;
  /** Moves the canvas into `host` and starts drawing; the returned function takes it out again. `onFrame` learns whether the view stands still. */
  mount(host: HTMLElement, onFrame: (still: boolean) => void): () => void;
  /** The whole city (null) or one place. */
  show(id: string | null, instant?: boolean): void;
  setFace(id: string, face: CardFace): void;
  setFree(free: Free): void;
  setGlow(id: string, glow: number): void;
  setLamps(count: number): void;
  setCandles(ids: readonly string[]): void;
  setYou(at: LatLng | null): void;
  where(id: string): Spot | null;
  pick(x: number, y: number): string | null;
}

/** Hex as the light itself, not as a colour on the screen: the lamplight of the approved design was mixed this way. */
const light = (hex: number) => new Color().setHex(hex, LinearSRGBColorSpace);

function board(w: number, h: number): Shape {
  const r = 0.7;
  const a = w / 2;
  const b = h / 2;
  const s = new Shape();
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b);
  s.quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r);
  s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b);
  s.quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r);
  s.quadraticCurveTo(-a, -b, -a + r, -b);
  return s;
}

const pictures = new Map<string, Promise<HTMLImageElement | null>>();
function picture(url: string): Promise<HTMLImageElement | null> {
  let p = pictures.get(url);
  if (!p) {
    p = new Promise((done) => {
      const img = new Image();
      img.onload = () => done(img);
      img.onerror = () => {
        pictures.delete(url); // a later visit tries again
        done(null);
      };
      img.src = url;
    });
    pictures.set(url, p);
  }
  return p;
}

/** Throws when the browser has no WebGL. */
export function createTable(): Table {
  const canvas = document.createElement("canvas");
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  // the light never moves, so the shadows are drawn again only when a card changes
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new Scene();
  scene.background = new Color("#0b0d12");
  const fog = new Fog(light(0x0b0d12), 200, 700);
  scene.fog = fog;
  const camera = new PerspectiveCamera(FOV, 1, 1, 3000);
  scene.add(new HemisphereLight(light(0xaebbd6), light(0x3a2a18), 0.2 * Math.PI));
  const lamp = new SpotLight(light(0xffc98a), 0.92 * Math.PI, 0, 0.5, 1, 0);
  lamp.position.set(-150, 330, 210);
  lamp.target.position.set(0, 0, -6);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.radius = 5;
  lamp.shadow.bias = -0.0006;
  lamp.shadow.normalBias = 0.5;
  lamp.shadow.camera.near = 100;
  lamp.shadow.camera.far = 700;
  scene.add(lamp, lamp.target);

  const standing = new Map<string, Standing>();
  let W = 1;
  let H = 1;
  let free: Free = { left: 0, top: 0, right: 0, bottom: 0 };
  let active: string | null = null;
  let cityAz = 0;
  const now: Pose = { x: 0, y: 0, z: 0, az: 0, el: 0.6, r: 200 };
  let flight: { from: Pose; to: Pose; at: number; ms: number } | null = null;
  let shownBefore = false;
  let dirty = 3;
  const touch = () => (dirty = 3); // a texture can take a frame or two to reach the screen
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  const paperTexture = (c: HTMLCanvasElement) => {
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  };

  // ---- the table, the paper and the lamps ----
  const table = new Group();
  scene.add(table);
  const wood = new Mesh(new PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: "#1d1a19", roughness: 0.75 }));
  wood.position.y = -0.5;
  wood.receiveShadow = true;
  const paper = new Mesh(new BoxGeometry(PAPER.w, 0.4, PAPER.h), new MeshStandardMaterial({ map: paperTexture(mapPaper()), roughness: 0.95 }));
  paper.position.set(PAPER.x, -0.2, PAPER.z);
  paper.receiveShadow = paper.castShadow = true;
  table.add(wood, paper);

  const sparks = (size: number, stops: [number, string][]) => {
    const p = new Points(
      new BufferGeometry(),
      new PointsMaterial({ size, map: new CanvasTexture(lightSpot(stops)), transparent: true, depthWrite: false, blending: AdditiveBlending }),
    );
    p.frustumCulled = false;
    return p;
  };
  const lamps = sparks(5, [[0, "#fff4e0"], [0.14, "rgba(255,214,150,.95)"], [0.32, "rgba(255,181,71,.4)"], [1, "rgba(255,160,60,0)"]]);
  lamps.geometry.setAttribute("position", new Float32BufferAttribute(lampPoints(LAMP_TARGET).flatMap(([x, z]) => [x, 0.5, z]), 3));
  lamps.geometry.setDrawRange(0, 0);
  table.add(lamps);

  const poolOfLight = new CanvasTexture(lightSpot([[0, "rgba(255,200,120,.8)"], [0.4, "rgba(255,181,71,.28)"], [1, "rgba(255,170,80,0)"]]));
  const brass = new MeshStandardMaterial({ color: "#7d6133", roughness: 0.45, metalness: 0.35 });

  const you = new Group();
  you.add(
    new Mesh(new CylinderGeometry(3.1, 3.1, 0.5, 32), new MeshBasicMaterial({ color: "#1A1206" })),
    new Mesh(new CylinderGeometry(2.3, 2.3, 0.9, 32), new MeshBasicMaterial({ color: "#FFB547", fog: false })),
  );
  you.visible = false;
  table.add(you);

  let candles: Points<BufferGeometry, PointsMaterial> | null = null;

  // ---- the places ----
  function add(site: PhoneSite) {
    if (standing.has(site.id)) return;
    const [x, z] = onTable(site.lat, site.lng);
    const bridge = isBridge(site);
    const group = new Group();
    const lean = new Group();
    lean.rotation.x = -TILT;
    group.add(lean);
    group.position.set(x, 0, z);
    group.rotation.y = cityAz;
    const foot = new Mesh(new BoxGeometry(9, 0.9, 3.2), brass);
    foot.position.y = 0.45;
    foot.castShadow = foot.receiveShadow = true;
    const halo = new Mesh(
      new PlaneGeometry(74, 46).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ map: poolOfLight, transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: 0 }),
    );
    halo.position.set(0, 0.12, 9);
    group.add(foot, halo);
    scene.add(group);
    let pin: Mesh | null = null;
    if (bridge) {
      pin = new Mesh(new CylinderGeometry(BRIDGE_R, BRIDGE_R, 0.7, 28), brass);
      pin.position.set(x, 0.4, z);
      pin.castShadow = true;
      table.add(pin);
    }
    if (site.is_memorial) {
      candles = sparks(4.2, [[0, "#fff"], [0.12, "rgba(255,244,224,.98)"], [0.3, "rgba(255,220,170,.35)"], [1, "rgba(255,200,140,0)"]]);
      candles.geometry.setAttribute("position", new Float32BufferAttribute([], 3));
      group.add(candles);
    }
    standing.set(site.id, { site, bridge, x, z, group, lean, foot, halo, pin, card: null, face: "", w: CARD * 1.08, h: CARD * 0.8 });
    setFace(site.id, "closed");
  }

  function putCard(s: Standing, made: Paper) {
    const old = s.card;
    s.w = made.w * CARD;
    s.h = made.h * CARD;
    const map = paperTexture(made.canvas);
    map.wrapS = map.wrapT = RepeatWrapping;
    map.repeat.set(1 / s.w, 1 / s.h);
    map.offset.set(0.5, 0.5);
    const card = new Mesh(new ExtrudeGeometry(board(s.w, s.h), { depth: 0.55, bevelEnabled: false }).translate(0, 0, -0.55), [
      new MeshStandardMaterial({ map, roughness: 0.82 }),
      new MeshStandardMaterial({ color: "#cdbb98", roughness: 0.95 }),
    ] as Material[]);
    card.castShadow = card.receiveShadow = true;
    card.position.y = s.h / 2;
    s.lean.add(card);
    s.card = card;
    if (old) {
      s.lean.remove(old);
      old.geometry.dispose();
      for (const m of old.material as MeshStandardMaterial[]) {
        m.map?.dispose();
        m.dispose();
      }
    }
    renderer.shadowMap.needsUpdate = true;
    touch();
    if (active === s.site.id) fly(sitePose(s), 0);
  }

  function setFace(id: string, face: CardFace) {
    const s = standing.get(id);
    if (!s) return;
    const key = typeof face === "string" ? face : face.url;
    if (s.face === key) return;
    s.face = key;
    if (typeof face === "string") {
      putCard(s, postcard(siteName(s.site), twoLines(t(s.site.is_memorial ? "card.memorial" : face === "open" ? "card.here" : "card.closed"))));
      return;
    }
    void picture(face.url).then((img) => {
      if (s.face !== key) return; // another card was chosen meanwhile
      if (!img) s.face = ""; // so that choosing it again loads it again
      putCard(s, cabinetCard(face, img));
    });
  }

  // ---- the camera ----
  const eye = (p: Pose, cam = camera) => {
    cam.position.set(p.x + p.r * Math.sin(p.az) * Math.cos(p.el), p.y + p.r * Math.sin(p.el), p.z + p.r * Math.cos(p.az) * Math.cos(p.el));
    cam.lookAt(p.x, p.y, p.z);
  };
  const room = () => ({ w: Math.max(80, W - free.left - free.right), h: Math.max(80, H - free.top - free.bottom) });

  /** The closest view that keeps every card inside the free part of the screen. */
  function cityPose(): Pose {
    const f = room();
    const cam = new PerspectiveCamera(FOV, W / H, 1, 3000);
    const v = new Vector3();
    const tall = f.w / f.h < 1.25;
    const mx = (f.w - 12) / W;
    const my = (f.h - 34) / H;
    let best: Pose | null = null;
    for (const deg of tall ? [-30, -22] : [-12]) {
      const p: Pose = { x: 6, y: 0, z: -12, az: deg * RAD, el: tall ? 0.74 : 0.6, r: 420 };
      for (let i = 0; i < 40; i++) {
        eye(p, cam);
        cam.updateMatrixWorld();
        let [x0, x1, y0, y1] = [9, -9, 9, -9];
        for (const s of standing.values()) {
          const half = s.bridge ? 3 : s.w / 2;
          for (const y of [0, s.bridge ? 1 : s.h]) {
            for (const k of [-half, half]) {
              v.set(s.x + k * Math.cos(p.az), y, s.z - k * Math.sin(p.az)).project(cam);
              x0 = Math.min(x0, v.x);
              x1 = Math.max(x1, v.x);
              y0 = Math.min(y0, v.y);
              y1 = Math.max(y1, v.y);
            }
          }
        }
        const over = Math.max((x1 - x0) / 2 / mx, (y1 - y0) / 2 / my);
        const k = Math.tan((FOV * RAD) / 2) * p.r;
        const cx = ((x0 + x1) / 2) * k * (W / H);
        const cy = (((y0 + y1) / 2) * k) / Math.sin(p.el);
        p.x += cx * Math.cos(p.az) - cy * Math.sin(p.az);
        p.z += -cx * Math.sin(p.az) - cy * Math.cos(p.az);
        p.r *= Math.min(1.25, Math.max(0.8, over));
      }
      if (!best || p.r < best.r) best = p;
    }
    return best!;
  }

  /** Straight on to the card of a place. */
  function sitePose(s: Standing): Pose {
    const f = room();
    const half = Math.tan((FOV * RAD) / 2);
    const r = Math.max((s.w * 0.53) / (half * (W / H) * (f.w / W)), (s.h * 0.54) / (half * (f.h / H)));
    return { x: s.x, y: s.h / 2, z: s.z, az: cityAz, el: TILT + 0.03, r };
  }

  function fly(to: Pose, ms: number) {
    touch();
    if (!ms || calm.matches) {
      flight = null;
      Object.assign(now, to);
    } else flight = { from: { ...now }, to, at: performance.now(), ms };
  }

  /** Beside a chosen place only the places behind it are shown, so that nothing stands in front of it. */
  function showOnly() {
    const a = active ? standing.get(active) : undefined;
    for (const s of standing.values()) {
      const inFront = a && s !== a && (s.x - a.x) * Math.sin(cityAz) + (s.z - a.z) * Math.cos(cityAz) > -14;
      s.group.visible = s === a || (!s.bridge && !inFront);
    }
    renderer.shadowMap.needsUpdate = true;
    touch();
  }

  function show(id: string | null, instant = false) {
    shownBefore = true;
    const s = id ? standing.get(id) : undefined;
    active = s ? s.site.id : null;
    if (!s) {
      const p = cityPose();
      cityAz = p.az;
      for (const o of standing.values()) o.group.rotation.y = cityAz;
      showOnly();
      fly(p, instant ? 0 : FLY_MS);
      return;
    }
    showOnly();
    fly(sitePose(s), instant ? 0 : FLY_MS);
  }

  const refit = (ms: number) => {
    const s = active ? standing.get(active) : undefined;
    fly(s ? sitePose(s) : cityPose(), ms);
  };

  function resize() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    if (box.width === W && box.height === H) return;
    W = box.width;
    H = box.height;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    place();
    refit(0);
  }
  /** Moves the middle of the picture to the middle of the free part of the screen. */
  function place() {
    camera.setViewOffset(W, H, -(free.left - free.right) / 2, -(free.top - free.bottom) / 2, W, H);
    camera.updateProjectionMatrix();
    touch();
  }

  // ---- drawing ----
  let frameId = 0;
  let onFrame: (still: boolean) => void = () => {};
  function frame(at: number) {
    frameId = requestAnimationFrame(frame);
    if (flight) {
      const u = Math.min(1, Math.max(0, (at - flight.at) / flight.ms));
      const e = u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
      for (const k of ["x", "y", "z", "az", "el", "r"] as const) now[k] = flight.from[k] + (flight.to[k] - flight.from[k]) * e;
      if (u >= 1) flight = null;
      touch();
    }
    if (!dirty) return;
    dirty--;
    eye(now);
    fog.near = now.r * 1.05;
    fog.far = now.r * 2.5 + 120;
    renderer.render(scene, camera);
    onFrame(!flight);
  }

  function mount(host: HTMLElement, frameDone: (still: boolean) => void) {
    host.append(canvas);
    onFrame = frameDone;
    resize();
    touch();
    const seen = new ResizeObserver(resize);
    seen.observe(host);
    cancelAnimationFrame(frameId);
    frameId = requestAnimationFrame(frame);
    return () => {
      seen.disconnect();
      if (canvas.parentElement !== host) return; // the next view has already taken it
      cancelAnimationFrame(frameId);
      canvas.remove();
    };
  }

  // the system may take the picture back while the phone is locked; three.js restores the rest itself
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", () => {
    renderer.shadowMap.needsUpdate = true;
    touch();
  });

  const ray = new Raycaster();
  const v = new Vector3();
  return {
    canvas,
    get shownBefore() {
      return shownBefore;
    },
    add,
    mount,
    show,
    setFace,
    setFree(next) {
      if (next.left === free.left && next.top === free.top && next.right === free.right && next.bottom === free.bottom) return;
      free = next;
      place();
      refit(REFIT_MS);
    },
    setGlow(id, glow) {
      const s = standing.get(id);
      if (!s || s.site.is_memorial) return;
      s.halo.material.opacity = 0.1 + 0.45 * glow;
      touch();
    },
    setLamps(count) {
      lamps.geometry.setDrawRange(0, Math.min(count, LAMP_TARGET));
      touch();
    },
    setCandles(ids) {
      if (!candles) return;
      const at = ids.slice(-240).flatMap((id) => {
        const [x, z] = candlePoint(id);
        return [x, 1.5, z];
      });
      candles.geometry.setAttribute("position", new Float32BufferAttribute(at, 3));
      candles.geometry.setDrawRange(0, at.length / 3);
      touch();
    },
    setYou(at) {
      const p = at && onTable(at.lat, at.lng);
      you.visible = !!p && onPaper(p);
      if (p) you.position.set(p[0], 0.4, p[1]);
      touch();
    },
    where(id) {
      const s = standing.get(id);
      if (!s) return null;
      const half = s.bridge ? BRIDGE_R : s.w / 2;
      const at = (y: number, side = 0) => {
        v.set(s.x + side * Math.cos(cityAz), y, s.z - side * Math.sin(cityAz)).project(camera);
        return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
      };
      const foot = at(0);
      return { x: foot.x, half: Math.abs(at(0, half).x - foot.x), foot: foot.y, top: at(s.bridge ? 1 : s.h).y };
    },
    pick(x, y) {
      ray.setFromCamera(new Vector2((x / W) * 2 - 1, 1 - (y / H) * 2), camera);
      let best: { id: string; d: number } | null = null;
      for (const s of standing.values()) {
        const o: Object3D | null = s.bridge ? s.pin : s.card;
        const hit = o && ray.intersectObject(o)[0];
        if (hit && (!best || hit.distance < best.d)) best = { id: s.site.id, d: hit.distance };
      }
      return best && best.id;
    },
  };
}

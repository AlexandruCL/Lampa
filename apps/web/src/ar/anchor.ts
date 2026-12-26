/** Keeps a photograph on its spot of the street while the phone turns: plain geometry on the angles of `deviceorientation`. */

type V3 = readonly [number, number, number];
/** Device to world, by rows. The world is east, north, up. */
export type Pose = readonly [V3, V3, V3];
/** A spot on the screen in pixels from its middle, x to the right and y down. */
export type Spot = { x: number; y: number };
/** The direction of a spot and of the screen's right side at the moment the photograph was put there. */
export type Anchor = { to: V3; right: V3 };
export type Seen = Spot & { /** Clockwise, in degrees. */ roll: number };

const rad = (d: number) => (d * Math.PI) / 180;

/** The rotation of the W3C Device Orientation text: Z by alpha, X by beta, Y by gamma. */
export function poseOf(alpha: number, beta: number, gamma: number): Pose {
  const [cz, sz, cx, sx, cy, sy] = [Math.cos(rad(alpha)), Math.sin(rad(alpha)), Math.cos(rad(beta)), Math.sin(rad(beta)), Math.cos(rad(gamma)), Math.sin(rad(gamma))];
  return [
    [cz * cy - sz * sx * sy, -cx * sz, cy * sz * sx + cz * sy],
    [cy * sz + cz * sx * sy, cz * cx, sz * sy - cz * cy * sx],
    [-cx * sy, sx, cx * cy],
  ];
}

const toWorld = (m: Pose, v: V3): V3 => [
  m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
  m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
  m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
];
const toDevice = (m: Pose, v: V3): V3 => [
  m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2],
  m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2],
  m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2],
];
/** From the device's x and y to the screen's, when the page is turned by `angle` (screen.orientation.angle), and back with -angle. */
const turned = ([x, y, z]: V3, angle: number): V3 => {
  const [c, s] = [Math.cos(rad(angle)), Math.sin(rad(angle))];
  return [x * c - y * s, x * s + y * c, z];
};

/** `focal` is the camera's focal length in screen pixels. */
export function hold(pose: Pose, spot: Spot, focal: number, angle = 0): Anchor {
  const n = Math.hypot(spot.x, spot.y, focal);
  return {
    to: toWorld(pose, turned([spot.x / n, -spot.y / n, -focal / n], -angle)),
    right: toWorld(pose, turned([1, 0, 0], -angle)),
  };
}

/** Where the held spot is on the screen now; null when it is behind the phone. */
export function seen(anchor: Anchor, pose: Pose, focal: number, angle = 0): Seen | null {
  const [x, y, z] = turned(toDevice(pose, anchor.to), angle);
  if (z > -0.1) return null;
  const [rx, ry] = turned(toDevice(pose, anchor.right), angle);
  return { x: (focal * x) / -z, y: (focal * y) / z, roll: (Math.atan2(-ry, rx) * 180) / Math.PI };
}

/** Half the long side of a phone's main camera seen through a video, in degrees. */
const HALF_LONG_SIDE = 32.5;

/** The focal length in screen pixels of a video shown with `object-fit: cover`; of the view itself while there is no video. */
export function focalOf(view: { width: number; height: number }, video?: { width: number; height: number }): number {
  const v = video && video.width && video.height ? video : view;
  const cover = Math.max(view.width / v.width, view.height / v.height);
  return (Math.max(v.width, v.height) * cover) / 2 / Math.tan(rad(HALF_LONG_SIDE));
}

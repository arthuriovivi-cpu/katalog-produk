// Suasana ruangan: cat dinding, siang atau malam, dan pantulan cahaya semua lampu.

import { linear } from "./colour.js";

/** [nama, sebutan, cat dinding, rak malam, rak siang]. Yang pertama dipakai kalau belum memilih. */
export const PAINTS = [
  ["jambu", "Jambu", "#ff9fb8", "#8a2b6b", "#fff0f3"],
  ["persik", "Persik", "#ff8a6b", "#8c2f4b", "#ffede7"],
  ["kunyit", "Kunyit", "#ffc02e", "#9a3b1c", "#fff6e4"],
  ["pandan", "Pandan", "#37b27c", "#0d5a5c", "#e3f3e9"],
  ["laut", "Laut", "#4d7dff", "#2b2a9a", "#e1ebff"],
  ["ubi", "Ubi", "#a98bff", "#4a2aa0", "#f0edff"],
];

const DUSK = linear("#8f7bff");
const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);

/**
 * Cahaya di sekitar lampu. `day` 0..1, `lit` = seberapa banyak lampu yang menyala (0..1),
 * `awake` = seberapa menyala lampu yang seharusnya menyala. Kalau semuanya padam, tokonya gelap.
 */
export function roomLight(paint, day, lit, awake = 1) {
  const night = {
    above: DUSK.map(
      (value, i) => (value * 0.6 + paint[i] * 0.35 + 0.12) * 0.42 + paint[i] * lit * 0.12,
    ),
    below: paint.map((value) => (value * 0.5 + 0.1) * 0.32 + value * lit * 0.2),
    sun: [0, 0, 0],
    front: [0.3, 0.28, 0.29].map((value) => value * (0.75 + lit * 0.75)),
    wall: DUSK.map((value) => ((value * 0.75 + 0.1) * 0.24 + lit * 0.055) * (0.42 + 0.58 * awake)),
  };
  const noon = {
    above: [0.62, 0.66, 0.74],
    below: paint.map((value) => value * 0.34 + 0.2),
    sun: [1.05, 0.99, 0.88],
    front: [0.3, 0.3, 0.31],
    wall: [0.42, 0.42, 0.45],
  };
  return Object.fromEntries(
    Object.keys(night).map((name) => [name, mix(night[name], noon[name], day)]),
  );
}

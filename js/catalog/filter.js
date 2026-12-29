// Menyaring, menghitung, dan mengurutkan. Tidak menyentuh layar, jadi mudah diuji.

import { FEATURES, KINDS, NOTHING, PER_PAGE, STUFFS, TONES } from "./options.js";

const plain = (text) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const words = new WeakMap();
function wordsOf(lamp) {
  if (!words.has(lamp)) {
    const { name, kind, stuff, tone, note } = lamp;
    const able = FEATURES.filter(([value]) => lamp.features.includes(value)).map((row) => row[1]);
    words.set(lamp, plain(`${name} lampu ${kind} ${stuff} ${tone} ${able.join(" ")} ${note}`));
  }
  return words.get(lamp);
}

const listed = (chosen, value) => chosen.length === 0 || chosen.includes(value);
const within = ([low, high], value) => value >= low && value <= high;

// Di dalam satu kelompok cukup salah satu yang cocok (kaca ATAU logam),
// antarkelompok harus cocok semua. Fitur sebaliknya: lampunya harus punya semuanya.
const RULES = {
  kind: (lamp, choice) => listed(choice.kind, lamp.kind),
  tone: (lamp, choice) => listed(choice.tone, lamp.tone),
  stuff: (lamp, choice) => listed(choice.stuff, lamp.stuff),
  features: (lamp, choice) => choice.features.every((name) => lamp.features.includes(name)),
  kelvin: (lamp, { kelvin: [low, high] }) => {
    const [from, to] = Array.isArray(lamp.kelvin) ? lamp.kelvin : [lamp.kelvin, lamp.kelvin];
    return from <= high && to >= low; // yang warnanya bisa diatur cocok kalau rentangnya bersinggungan
  },
  price: (lamp, choice) => within(choice.price, lamp.price),
  lumen: (lamp, choice) => within(choice.lumen, lamp.lumen),
  find: (lamp, choice) =>
    plain(choice.find)
      .split(/\s+/)
      .every((word) => wordsOf(lamp).includes(word)),
};

export const GROUPS = Object.keys(RULES);

/** Apakah sebuah lampu cocok? `except` = kelompok yang tidak ikut diperiksa. */
export const matches = (lamp, choice, except) =>
  GROUPS.every((group) => group === except || RULES[group](lamp, choice));

export const search = (lamps, choice) => lamps.filter((lamp) => matches(lamp, choice));

/** Kelompok yang sedang dipakai menyaring. */
export const activeGroups = (choice) =>
  GROUPS.filter((group) => String(choice[group]) !== String(NOTHING[group]));

/** Berapa lampu yang akan tersisa kalau sebuah pilihan ditekan. */
export function countOptions(lamps, choice) {
  const count = (group, options) => {
    const rest = lamps.filter((lamp) =>
      matches(lamp, choice, group === "features" ? undefined : group),
    );
    return Object.fromEntries(
      options.map(([value]) => [
        value,
        rest.filter((lamp) =>
          group === "features" ? lamp.features.includes(value) : lamp[group] === value,
        ).length,
      ]),
    );
  };
  return {
    kind: count("kind", KINDS),
    tone: count("tone", TONES),
    stuff: count("stuff", STUFFS),
    features: count("features", FEATURES),
  };
}

/** Banyaknya lampu di antara tiap dua titik perhentian, untuk grafik kecil di atas penggesernya. */
export function spread(lamps, choice, group, stops) {
  const rest = lamps.filter((lamp) => matches(lamp, choice, group)).map((lamp) => lamp[group]);
  return stops
    .slice(1)
    .map((to, i) => rest.filter((value) => value > stops[i] && value <= to).length);
}

const ORDERS = {
  laris: (a, b) => b.sold - a.sold,
  terbaru: (a, b) => b.since.localeCompare(a.since),
  murah: (a, b) => a.price - b.price,
  mahal: (a, b) => b.price - a.price,
  terang: (a, b) => b.lumen - a.lumen,
};

/** Yang nilainya sama tetap memakai urutan unggulan. */
export const arrange = (lamps, sort) => (ORDERS[sort] ? lamps.toSorted(ORDERS[sort]) : lamps);

/** Potong jadi halaman. Nomor yang kelewatan dikembalikan ke halaman terakhir. */
export function paginate(lamps, page) {
  const pages = Math.max(1, Math.ceil(lamps.length / PER_PAGE));
  const now = Math.min(pages, Math.max(1, page));
  return { pages, page: now, shown: lamps.slice((now - 1) * PER_PAGE, now * PER_PAGE) };
}

/** Kalau tidak ada yang cocok: kelompok mana yang sebaiknya dilonggarkan, dan dapat berapa lampu. */
export const loosen = (lamps, choice) =>
  activeGroups(choice)
    .map((group) => ({
      group,
      count: search(lamps, { ...choice, [group]: NOTHING[group] }).length,
    }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count);

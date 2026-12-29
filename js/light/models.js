// Bentuk semua lampu. Satuannya: rak ada di tinggi 0, rel gantungan di tinggi 100.

import { arc, join, lathe, place, sheet, TAU, through, tube } from "./mesh.js";
import { linear } from "./colour.js";

const WHITE = linear("#f4f1ec");
const STEEL = linear("#d8dade");
const BRASS = linear("#f5ab3a");
const DARK = linear("#2a2a30");
const WOOD = linear("#ee9a3c");

// --- Alat bentuk. Titik-titiknya ditulis sebagai teks "x y, x y, ..." supaya ringkas. ---

const points = (text) => text.split(",").map((pair) => pair.trim().split(" ").map(Number));
const route = (text) => through(points(text).map(([x, y]) => [x, y, 0]));

/** Diputar di sumbu tegak: x = jari-jari, dari bawah ke atas. `turned` bersudut, `smooth` mulus. */
const turned = (text, options) => lathe(points(text), options);
const curve = (text) => {
  const path = route(text);
  return Array.from({ length: 41 }, (_, i) => path(i / 40).slice(0, 2));
};
const smooth = (text, options) => lathe(curve(text), options);

const rod = (r, from, to) => turned(`0 ${from}, ${r} ${from}, ${r} ${to}, 0 ${to}`, { sides: 28 });

/** Piringan bertepi bulat, alasnya di tinggi y. */
const disc = (r, y, h) =>
  lathe([[0, y], ...arc(r - h / 2, y + h / 2, h / 2, h / 2, -90, 90, 10), [0, y + h]]);

const round =
  (rows, sides) =>
  (r, y, x = 0, z = 0) =>
    place(lathe(arc(0, 0, r, r, -90, 90, rows), { sides }), { at: [x, y, z] });
const globe = round(32, 64);
const bead = round(14, 28);

/** Pipa lewat titik-titik di bidang tegak. `stick` ujungnya bulat. */
const pipe = (text, r, steps = 40) => tube(route(text), r, { steps, closed: true });
const stick = (text, r, steps) => {
  const ends = [0, -1].map((i) => bead(r, ...points(text).at(i).reverse()));
  return join(pipe(text, r, steps), ...ends);
};

/** Lingkaran dari pipa, berdiri menghadap kita. Ujungnya sedikit menindih supaya tidak bercelah. */
const hoop = (size, r, y = 0, x = 0) => {
  const at = (t) => [x + Math.sin(t * 6.3) * size, y + Math.cos(t * 6.3) * size, 0];
  return tube(at, r, { closed: true, steps: size > 5 ? 96 : 24 });
};

/** Balok bersudut lembut. */
const block = (w, h, d, y) => {
  const bend = (value) => (Math.sign(value) * Math.abs(value) ** 0.2) / 2;
  const at = (u, v) => {
    const [a, b] = [u * TAU, (v - 0.5) * Math.PI];
    const wide = bend(Math.cos(b)) * 2;
    return [bend(Math.cos(a)) * wide * w, bend(Math.sin(b)) * h, bend(Math.sin(a)) * wide * d];
  };
  return place(sheet(at, 64, 20), { at: [0, y, 0] });
};

/** Hadapkan ke kita: bagian atasnya menjadi bagian depan. */
const facing = (mesh, x, y, z = 0) => place(mesh, { turn: [Math.PI / 2, 0, 0], at: [x, y, z] });

// --- Bahan. `shown: 0` = tidak kena bohlamnya sendiri. ---

// Ruangannya redup, jadi permukaan bercat dibuat lebih banyak memantul supaya warnanya tetap cerah.
const vivid = (colour) => colour.map((value) => value * 1.4);
const coat = (mesh, colour, more) => ({ mesh, colour: vivid(colour), rough: 0.34, ...more });
const gloss = (mesh, colour, more) => coat(mesh, colour, { rough: 0.12, ...more });
const wood = (mesh, colour = WOOD) => coat(mesh, colour, { rough: 0.6, pattern: [4, 1, 1, 1] });
const metal = (mesh, colour = BRASS) => coat(mesh, colour, { metal: 0.45, rough: 0.28, shown: 0 });
const milk = (mesh, colour, more) => ({ mesh, colour, glow: 1, rough: 0.2, ...more });
const neon = (mesh, colour = WHITE) => milk(mesh, colour, { glow: 1.25, shown: 0 });
const paper = (mesh, colour, more) => ({ mesh, colour, glow: 0.9, rough: 0.9, ...more });
const cloth = (mesh, colour) => paper(mesh, colour, { pattern: [7, 1, 1, 1] });
const bare = (r, y, x) => ({ mesh: bead(r, y, x), colour: WHITE, glow: 1.6, rough: 0.4 });

/** Kaca bening berwarna. Dindingnya dua lapis supaya terlihat tebal di tepinya. */
const glass = (text, colour) =>
  [1.6, 0].map((cut) => ({
    mesh: lathe(curve(text).map(([r, y]) => [Math.max(0, r - cut), y])),
    ...{ colour, clear: cut ? 0.9 : 0.8, glow: 1.1, rough: 0.06, shown: 0 },
  }));

/** Anyaman dengan bingkai di kedua tepinya. */
const cane = (profile, colour, across, along) => {
  const rims = [profile[0], profile.at(-1)].map(([r, y]) => facing(hoop(r, 0.8), 0, y));
  const woven = { glow: 0.14, rough: 0.6, pattern: [3, across, along, 1] };
  return [coat(lathe(profile, { sides: 96 }), colour, woven), coat(join(...rims), colour)];
};

/** Tudung dua lapis: `colour` di luar, `inside` di dalam. Selapis saja membuat tepinya bocor. */
const shade = (paint, profile, colour, inside = WHITE, options) => {
  const inner = profile.map(([r, y]) => [Math.max(0, r - 0.4), y]);
  return [
    paint(lathe([inner[0], ...profile, inner.at(-1)], options), colour),
    { ...paint(lathe(inner, options), inside), colour: inside },
  ];
};

// --- Kerangka ---

/** Kabel dan rumah kabel di rel, sampai ke puncak lampunya. */
const cord = (top, colour = DARK) => [
  coat(rod(0.34, top, 97.5), colour, { shown: 0 }),
  coat(turned("0 97.2, 3.4 97.2, 4.6 98.4, 4.6 100, 0 100"), colour, { shown: 0 }),
];

const bulb = (y, reach, x = 0, z = 0) => ({ at: [x, y, z], reach });

/** Bohlam semu jauh di belakang, supaya bentuk yang panjang menyala rata. */
const even = (y) => bulb(y, 50, 0, -50);

/**
 * `view` = cara memandangnya, `shape` = letak bohlam, cahayanya di dinding (`cast`), dan kaki
 * yang menapak di rak: `feet` = [x, jari-jari, maju].
 */
const lamp = (view, { cast, ...shape }, parts) => ({
  ...view,
  ...shape,
  cast: { up: 0, down: 0, side: 0, ...cast },
  parts,
});

// Yang bergantung dilihat sedikit dari bawah, yang berdiri dari atas. `z` = jarak ke dinding.
const HANG = { pitch: -0.2, z: 20 };
const TABLE = { pitch: 0.13, z: 17 };
const FLOOR = { pitch: 0.05, z: 17 };
const WALL = { pitch: 0, z: 8 };

const MODELS = {
  // --- Gantung. `wire` = warna kabelnya. ---

  // Bola kaca susu
  bulan({ colour = WHITE, wire }) {
    return lamp(HANG, { middle: 47, bulb: bulb(42, 18), cast: { side: 1 } }, [
      ...cord(67, wire),
      milk(globe(18.5, 47), colour),
      metal(turned("0 63, 5.4 63, 5.4 65.8, 3.4 68, 0 68")),
    ]);
  },
  // Kubah logam
  tudung({ colour, inside, wire }) {
    const dome = [[23.4, 35], ...arc(0, 39, 23.4, 20, 0, 82, 26)];
    return lamp(HANG, { middle: 46, bulb: bulb(42, 17), cast: { down: 3.6 } }, [
      ...cord(63, wire),
      ...shade(coat, dome, colour, inside),
      metal(turned("0 57, 4 57, 4 60, 2.4 63, 0 63")),
      bare(5.6, 41),
    ]);
  },
  // Lampion kertas, bisa gepeng atau jangkung
  lampion({ colour, wide = 25, tall = 19, wire }) {
    const cast = { up: 0.42, down: 0.42, side: 0.75 };
    return lamp(HANG, { pitch: -0.1, middle: 46, bulb: bulb(43, 21), cast }, [
      ...cord(46 + tall, wire),
      paper(lathe(arc(0, 46, wide, tall, -72, 72, 40)), colour, { pattern: [2, 1, 15, 1] }),
      coat(disc(wide * 0.33, 45.4 + tall * 0.951, 1.2), DARK, { shown: 0 }),
    ]);
  },
  // Kubah anyaman rotan
  rotan({ colour, wire }) {
    const cast = { down: 1.6, side: 0.05, net: 9 };
    return lamp(HANG, { middle: 46, bulb: bulb(43, 17), cast }, [
      ...cord(61, wire),
      ...cane(arc(0, 34, 25, 27, 0, 80, 30), colour, 36, 11),
      coat(disc(5, 60, 1.6), colour, { shown: 0 }),
      bare(5, 43),
    ]);
  },
  // Kaca berwarna dengan bohlam terlihat
  lonceng({ colour, wire }) {
    const pear = [[0, 40.4], ...arc(0, 47, 6.6, 6.6, -90, 42, 20), [2.4, 56], [2.4, 60]];
    return lamp(HANG, { middle: 48, bulb: bulb(47, 14), cast: { side: 1 } }, [
      ...cord(72, wire),
      metal(turned("0 58, 2.6 58, 2.6 65, 3.8 67, 3.8 73, 0 73")),
      { mesh: lathe(pear), colour: WHITE, glow: 2, rough: 0.3 },
      ...glass("18 33, 19.4 40, 18 49, 13 57, 7 62.6, 3.8 66, 3.4 69", colour),
    ]);
  },
  // Kerucut lebar seperti caping
  caping({ colour, accent = WHITE, woven, wire }) {
    const cone = points("27.5 40, 3 57");
    const cast = { down: 5, net: woven ? 9 : 0 };
    return lamp(HANG, { middle: 48, bulb: bulb(42, 21), cast }, [
      ...cord(62, wire),
      ...(woven ? cane(cone, colour, 44, 9) : shade(coat, cone, colour)),
      coat(turned("0 55, 3.4 55, 3.4 62, 0 62"), accent, { shown: 0 }),
      bare(6, 42),
    ]);
  },
  // Tiga bola kaca tersusun tegak
  sate({ colour = WHITE, second = WHITE, third = WHITE, wire }) {
    const balls = points("13 34, 9.4 57, 6.6 73.4");
    const spots = balls.map(([, y]) => [0, y]);
    return lamp(HANG, { middle: 50, bulb: bulb(34, 13), spots, cast: { side: 1 } }, [
      ...cord(80, wire),
      ...balls.map(([r, y], i) =>
        milk(globe(r, y), [colour, second, third][i], { bulb: bulb(y - r / 4, r) }),
      ),
      metal(join(disc(3.6, 46.2, 2), disc(3, 65.6, 1.8), disc(2.4, 79.4, 2))),
    ]);
  },
  // Cincin tegak yang menyala, makin ke bawah makin tebal
  cincin({ colour = WHITE, wire }) {
    const body = hoop(21, (t) => 1.5 + 3 * Math.sin(t * Math.PI) ** 2);
    return lamp(HANG, { middle: 48, bulb: even(48), cast: { side: 1, ring: 21 } }, [
      ...cord(72, wire),
      neon(place(body, { turn: [0, 0.35, 0], at: [0, 48, 0] }), colour),
      metal(turned("0 66.4, 2.2 66.4, 2.2 71, 1.4 73, 0 73")),
    ]);
  },
  // Tiga piringan bertingkat, disinari tabung yang menembus tengahnya
  tingkat({ colour, second, third, wire }) {
    const plate = (r, y, tint) => coat(disc(r, y, 2.4), tint, { bulb: bulb(y - 6, 12) });
    return lamp(HANG, { middle: 50, bulb: bulb(47, 16), cast: { down: 0.8, side: 0.5 } }, [
      ...cord(66, wire),
      neon(rod(5, 33.4, 60)),
      plate(27, 59, colour),
      plate(19.5, 46.4, second),
      plate(12, 34, third),
      metal(turned("0 61, 3 61, 3 64, 1.8 67, 0 67")),
    ]);
  },
  // Tetesan kaca dengan bola menyala di dalamnya
  tetes({ colour, wire }) {
    const drop = "0 26, 7 27, 14 32, 17 41, 15 50, 10.4 59, 6 67, 3.2 75, 2 82";
    return lamp(HANG, { middle: 50, bulb: bulb(42, 16), cast: { side: 1 } }, [
      ...cord(82, wire),
      milk(globe(8, 42), WHITE, { glow: 2.2 }),
      ...glass(drop, colour),
      metal(turned("0 78, 2.9 78, 2.9 84, 0 84")),
    ]);
  },
  // Kubah kertas berlipit
  lipit({ colour, wire }) {
    const wave = (angle, v) => 1 + 0.06 * Math.cos(angle * 28) * (1 - v * 0.7);
    const dome = smooth("26 34, 25 41, 21 50, 14.4 57.6, 7.6 62.4, 5 64", { sides: 168, wave });
    const cast = { up: 0.25, down: 2.2, side: 0.6 };
    return lamp(HANG, { middle: 48, bulb: bulb(43, 18), cast }, [
      ...cord(65, wire),
      paper(dome, colour, { pattern: [1, 28, 1, 0.6] }),
      coat(disc(5.6, 63.4, 1.8), DARK, { shown: 0 }),
      bare(5, 43),
    ]);
  },
  // Batang mendatar menyala, digantung dua kabel
  palang({ colour, timber, wire = DARK }) {
    const lay = (mesh, side) => place(mesh, { turn: [0, 0, side * 1.5708], at: [0, 46, 0] });
    const cap = lathe([...arc(0, -23, 4.8, 4.8, -90, 0, 14), [4.8, -15]]);
    const caps = join(lay(cap, 1), lay(cap, -1));
    const cords = join(pipe("-1.4 97.5, -19 50", 0.34, 4), pipe("1.4 97.5, 19 50", 0.34, 4));
    return lamp(HANG, { middle: 46, bulb: even(46), cast: { side: 1, span: [18, 0] } }, [
      cord(97, wire)[1],
      coat(cords, wire, { shown: 0 }),
      neon(lay(rod(4.4, -16, 16), 1)),
      { ...(timber ? wood : coat)(caps, colour), shown: 0 },
    ]);
  },

  // --- Meja ---

  // Jamur, kaca berwarna utuh
  jamur({ colour, stem = colour }) {
    const brim = [...points("9 33.4, 20 33.6"), ...arc(20, 37, 5, 3.4, -90, 0, 8)];
    const cap = lathe([...brim, ...arc(0, 37, 25, 19, 4, 90, 28)]);
    const leg = smooth("11.6 0, 12 1.4, 10.4 5, 8.2 11, 7 19, 7 27, 8.4 34");
    return lamp(TABLE, { middle: 30, bulb: bulb(42, 18), feet: [[0, 11]], cast: { side: 0.9 } }, [
      milk(cap, colour, { rough: 0.16 }),
      milk(leg, stem, { glow: 0.55, rough: 0.16 }),
    ]);
  },
  // Kaki keramik bulat dengan tudung kain berpita
  guci({ colour, cover = WHITE }) {
    const cast = { up: 1, down: 1.5, side: 0.32 };
    return lamp(TABLE, { middle: 32, bulb: bulb(43, 16), feet: [[0, 10]], cast }, [
      gloss(smooth("8.4 0, 12.6 2.4, 15.4 8, 14.6 14.6, 10 20, 4.4 22.6, 2.4 23.6"), colour),
      metal(rod(1.6, 23, 32)),
      ...shade(cloth, points("23 30, 16 56"), cover),
      coat(turned("23.2 29.9, 22.7 31.8"), colour, { shown: 0 }),
      bare(4, 42),
    ]);
  },
  // Lampu baca berlengan
  baca({ colour, joint = WHITE }) {
    const dome = [[11.2, -6], ...arc(0, -3, 11.2, 10.6, 0, 74, 20), ...points("3 7.4, 3 11, 0 11")];
    const head = shade(coat, dome, colour).map(({ mesh, ...part }) => ({
      ...part,
      mesh: place(mesh, { turn: [0, 0, 0.55], at: [14, 50, 0] }),
    }));
    const cast = { down: 2, lean: 0.55 };
    return lamp(TABLE, { middle: 32, bulb: bulb(47.8, 9, 15.4), feet: [[0, 13]], cast }, [
      coat(disc(13, 0, 3.6), colour),
      coat(join(pipe("-4 3, -15 32", 1.1, 4), pipe("-15 32, 7.4 61", 1.1, 4)), colour),
      coat(join(bead(2.6, 32, -15), bead(2.2, 3.8, -4), bead(2.6, 61, 7.4)), joint, { shown: 0 }),
      ...head,
      bare(4.4, 47.6, 15.4),
    ]);
  },
  // Lampu isi ulang kecil bertopi
  topi({ colour, accent = WHITE }) {
    const hat = points("19.3 33.6, 12.2 41.4, 10.8 50, 9.8 51.4, 0 52");
    return lamp(TABLE, { middle: 28, bulb: bulb(37, 15), feet: [[0, 10]], cast: { down: 1.9 } }, [
      coat(join(disc(10, 0, 3), smooth("4.6 2.4, 3.2 5, 2.6 12, 2.6 30, 3 40")), accent),
      milk(disc(9, 38.4, 1.6), WHITE, { glow: 1.4 }),
      ...shade(coat, hat, colour),
      coat(join(turned("12.5 41.6, 12 45"), disc(2.4, 51.6, 1.4)), accent, { shown: 0 }),
    ]);
  },
  // Telur kaca di atas cawan keramik
  telur({ colour = WHITE, cup }) {
    const egg = arc(0, 0, 1, 1, -90, 90, 40).map(([c, s]) => [
      17.4 * c * (1 - 0.14 * s),
      32 + 22 * s,
    ]);
    return lamp(TABLE, { middle: 28, bulb: bulb(26, 19), feet: [[0, 9]], cast: { side: 1 } }, [
      milk(lathe(egg), colour),
      gloss(smooth("9.4 0, 9 1.6, 5.6 4.6, 5.4 7.6, 9.4 12.4, 14 18.6, 16.4 25"), cup),
    ]);
  },
  // Cetak 3D bergelombang, bertumpuk seperti sarang tawon
  ombak({ colour }) {
    const outline = Array.from({ length: 121 }, (_, i) => {
      const [v, puff] = [i / 120, 0.76 + 0.24 * Math.abs(Math.sin((i / 24) * Math.PI)) ** 0.5];
      return [18.4 * Math.sin(Math.PI * (0.26 + 0.735 * v)) ** 0.7 * puff, v * 54];
    });
    return lamp(TABLE, { middle: 28, bulb: bulb(24, 19), feet: [[0, 12]], cast: { side: 0.9 } }, [
      paper(lathe(outline), colour, { rough: 0.5, pattern: [5, 1, 60, 1] }),
    ]);
  },
  // Cetak 3D berbentuk bawang, siungnya sedikit terpuntir
  bawang({ colour }) {
    const swell = (v) => Math.sin(Math.PI * Math.min(1, v * 1.2 + 0.05)) ** 0.7;
    const wave = (angle, v) => 1 + 0.15 * Math.cos(angle * 7 + v * 5) * swell(v);
    const outline = "9 0, 14.6 3, 18.4 10, 18.6 19, 15.6 28, 10.4 36, 5.6 43, 3.4 50, 3 57";
    const cast = { up: 0.2, side: 0.9 };
    return lamp(TABLE, { middle: 28, bulb: bulb(20, 19), feet: [[0, 10]], cast }, [
      paper(smooth(outline, { sides: 144, wave }), colour, { rough: 0.5, pattern: [5, 1, 64, 1] }),
    ]);
  },
  // Tumpukan balok warna-warni dengan bola menyala di atasnya
  totem({ colour, second, third, fourth = WHITE, timber }) {
    const paint = timber ? wood : gloss;
    return lamp(TABLE, { middle: 30, bulb: bulb(50, 12), feet: [[0, 14]], cast: { side: 1 } }, [
      paint(lathe([[0, 0], ...arc(0, 0, 15, 12, 0, 90, 24)]), colour),
      gloss(disc(10.6, 11.4, 3.6), fourth),
      paint(rod(7, 15, 25.6), second),
      paint(turned("0 25.6, 5 25.6, 13.4 38, 12.8 39, 0 39"), third),
      milk(globe(12, 50), WHITE, { bulb: bulb(47, 12) }),
    ]);
  },
  // Busur menyala di atas alas, seperti pelangi
  busur({ colour, second = WHITE, third = WHITE, base = WHITE }) {
    const arch = (r) => (t) => {
      const bend = Math.PI * r;
      const far = t * (48 + bend) - 24;
      const a = Math.min(Math.PI, Math.max(0, far / r));
      return [-Math.cos(a) * r, 28 + Math.sin(a) * r + Math.min(0, far, bend - far), 0];
    };
    return lamp(
      TABLE,
      { middle: 28, bulb: even(30), feet: [[0, 15]], cast: { side: 1, ring: 13 } },
      [
        ...[colour, second, third].map((tint, i) =>
          neon(tube(arch(20 - i * 6.6), 2.7, { closed: true, steps: 60 }), tint),
        ),
        coat(block(50, 6, 15, 3), base, { bulb: bulb(16, 12) }),
      ],
    );
  },
  // Kaktus dari batang neon
  kaktus({ colour, pot, flower }) {
    const stems = join(
      stick("0 12, 0 56", 4.2, 4),
      stick("0 25, -9 25.6, -12.6 30, -12.6 42", 3.2),
      stick("0 32, 9 32.6, 12.6 37, 12.6 50", 3.2),
    );
    const clay = "0 0, 8 0, 8.6 0.6, 10.4 12, 11.8 12.4, 11.8 16.4, 10.4 17, 9 15.4, 0 15.4";
    return lamp(
      TABLE,
      { middle: 28, bulb: even(38), feet: [[0, 9]], cast: { side: 1, span: [0, 14] } },
      [
        neon(stems, colour),
        coat(turned(clay), pot, { bulb: bulb(26, 9) }),
        milk(bead(2.6, 60, 2.4), flower),
      ],
    );
  },
  // Donat kaca susu yang berdiri
  donat({ colour = WHITE, base }) {
    return lamp(
      TABLE,
      { middle: 25, bulb: even(25), feet: [[0, 11]], cast: { side: 1, ring: 10 } },
      [neon(hoop(13.8, 7.6, 25), colour), gloss(disc(13, 0, 6), base, { bulb: bulb(20, 12) })],
    );
  },

  // --- Lantai ---

  // Joran pancing dengan pelampung menyala; kumparannya jadi sakelar
  pancing({ colour, grip = colour }) {
    const bend = route("-19 2, -20 24, -19 46, -14 66, -4 80, 7 86, 16 85");
    const pole = tube(bend, (t) => 1.1 - t * 0.7, { steps: 80, closed: true });
    const eye = (t) => hoop(1.1, 0.28, bend(t)[1] - t * 1.6, bend(t)[0] + 1.4 - t * 0.5);
    const hung = (mesh) => place(mesh, { at: [16, 0, 0] });
    return lamp(
      FLOOR,
      { middle: 45, bulb: bulb(45, 13, 16), feet: [[-19, 6]], cast: { side: 1 } },
      [
        coat(place(disc(9, 0, 2.6), { at: [-19, 0, 0] }), grip),
        metal(join(pole, ...[0.42, 0.58, 0.74, 0.88].map(eye)), STEEL),
        coat(join(pipe("-19.3 9, -20 25", 1.9, 4), facing(disc(3.4, 0, 3), -17, 28)), grip),
        coat(hung(rod(0.3, 58, 85)), DARK, { shown: 0 }),
        coat(hung(lathe(arc(0, 47, 12.4, 12.4, 0, 90))), colour),
        milk(hung(lathe(arc(0, 47, 12.4, 12.4, -90, 0))), WHITE),
      ],
    );
  },
  // Tudung drum yang ditopang tiang di tepinya
  tiang({ colour, pole = DARK, woven }) {
    const drum = points("19 62, 19 88");
    const cast = { up: 1.4, down: 1.4, side: woven ? 0.05 : 0.35, net: woven ? 9 : 0 };
    return lamp(FLOOR, { middle: 45, bulb: bulb(74, 18), feet: [[0, 19]], cast }, [
      coat(disc(19.6, 0, 2.2), pole),
      coat(pipe("-19.6 1, -19.6 88", 0.9, 4), pole, { shown: 0 }),
      ...(woven ? cane(drum, colour, 34, 10) : shade(cloth, drum, colour)),
      bare(4.4, 74),
    ]);
  },
  // Kolom cahaya pipih yang terpuntir
  kolom({ colour = WHITE, base = DARK }) {
    const wave = (angle, v) => {
      const a = angle + v * Math.PI;
      return 1 / Math.hypot(Math.cos(a) / 1.3, Math.sin(a) / 0.72);
    };
    const cast = { up: 0.3, side: 0.9, span: [0, 36] };
    return lamp(FLOOR, { middle: 45, bulb: even(47), feet: [[0, 11]], cast }, [
      coat(disc(13, 0, 3), base, { shown: 0 }),
      paper(turned("10 3, 10 91", { sides: 72, wave }), colour, { pattern: [5, 1, 70, 1] }),
    ]);
  },
  // Kaki tiga kayu dengan tudung kain
  kakitiga({ colour }) {
    const leg = (turn) => {
      const [x, z] = [Math.cos(turn), Math.sin(turn)];
      const at = (t) => [x * (3 + 16 * t), 64 - 64 * t, z * (3 + 16 * t)];
      return tube(at, (t) => 1.7 - t * 0.8, { closed: true, steps: 4 });
    };
    const cast = { up: 1.1, down: 1.5, side: 0.32 };
    const feet = points("16.7 0 9, -16.7 0 9, 0 0 -19");
    return lamp(FLOOR, { middle: 45, bulb: bulb(74, 17), feet, cast }, [
      wood(join(...[0.5, 2.64, -1.57].map(leg))),
      metal(disc(4, 62, 3)),
      ...shade(cloth, points("22 61, 15 88"), colour),
      bare(4.4, 73),
    ]);
  },
  // Satu batang dengan tiga kuncup bola
  kuncup({ colour, second = WHITE, third = WHITE }) {
    const balls = points("9 84 3, 7.4 58 -14, 6 42 13");
    const spots = balls.map(([, y, x]) => [x, y]);
    const stems = join(
      pipe("0 2, -1.4 28, 0 52, 3 78", 0.9),
      pipe("-1.3 22, -4 33, -11 41, -14 52", 0.8),
      pipe("-0.8 10, 2 19, 10 25, 13 38", 0.7),
    );
    return lamp(
      FLOOR,
      { middle: 45, bulb: bulb(84, 9, 3), spots, feet: [[0, 7]], cast: { side: 1 } },
      [
        coat(join(disc(10, 0, 2.6), stems), BRASS),
        ...balls.map(([r, y, x], i) =>
          milk(globe(r, y, x), [colour, second, third][i], { bulb: bulb(y - r / 4, r, x) }),
        ),
      ],
    );
  },
  // Tongkat menyala yang bersandar miring
  tongkat({ colour, base = colour }) {
    const cast = { side: 1, lean: -0.226, span: [0, 42] };
    return lamp(FLOOR, { middle: 45, bulb: even(47.5), feet: [[-10, 2]], cast }, [
      neon(stick("-10 4, 10 91", 1.9, 4)),
      coat(place(pipe("-10 4, 10 91", 2.4, 4), { at: [0, 0, -1.4] }), colour, { shown: 0 }),
      coat(globe(7, 6.6, -10), base, { bulb: bulb(18, 6, -6) }),
    ]);
  },

  // --- Dinding ---

  // Cakram di depan cahaya, seperti gerhana sabit
  gerhana({ colour }) {
    return lamp(WALL, { middle: 54, bulb: even(54), cast: { side: 1 } }, [
      neon(facing(disc(21.5, 0, 3), 0, 54)),
      coat(facing(disc(18.4, 0, 3), 4, 56.4, 5), colour, { shown: 0 }),
    ]);
  },
  // Dua corong bertemu di pinggang, menyorot ke atas dan ke bawah
  corong({ colour, timber }) {
    const waist = curve("12 35, 9.4 42, 6.4 48.6, 5.2 54, 6.4 59.4, 9.4 66, 12 73");
    const cast = { up: 0.66, down: 0.66 };
    return lamp(WALL, { z: 11, middle: 54, bulb: bulb(54, 13), cast }, [
      ...shade(timber ? wood : coat, waist, colour),
      metal(disc(7.4, 52, 4)),
    ]);
  },
  // Setengah bola porselen beralur, terbuka ke atas
  mangkuk({ colour }) {
    const wave = (angle, v) => 1 + 0.05 * Math.cos(angle * 16) * v;
    const bowl = arc(0, 61, 23, 22, -90, 0, 30);
    const glaze = (mesh, tint) =>
      gloss(mesh, tint, { glow: 0.6, rough: 0.3, pattern: [1, 16, 1, 0.7] });
    const cast = { up: 2.4, side: 0.2 };
    return lamp(WALL, { pitch: 0.18, z: 14, middle: 50, bulb: bulb(60, 14), cast }, [
      ...shade(glaze, bowl, colour, WHITE, { sides: 96, wave }),
    ]);
  },
  // Awan dari beberapa bola
  awan({ colour = WHITE }) {
    const balls = points("9 46.6 -17, 14 52 -5, 11 49 9.4, 7.8 45.4 19").map(([r, y, x]) =>
      milk(globe(r, y, x), colour, { bulb: bulb(y - r / 3, r, x, 2) }),
    );
    const cast = { side: 1, span: [13, 0] };
    return lamp(WALL, { z: 10, middle: 50, bulb: bulb(50, 18), cast }, balls);
  },
  // Batang tegak di depan cakram berwarna
  garis({ colour }) {
    const cast = { side: 1, span: [0, 24] };
    return lamp(WALL, { z: 11, middle: 54, bulb: even(54), cast }, [
      coat(facing(disc(15, 0, 2.4), 0, 54, -4), colour, { bulb: bulb(54, 7, 0, 4) }),
      neon(stick("0 28, 0 80", 2.6, 4)),
      metal(join(rod(3.1, 45, 47.4), rod(3.1, 60.6, 63))),
    ]);
  },
  // Kipas kertas berlipit
  kipas({ colour, hub = BRASS }) {
    const at = (u, v) => {
      const a = (8 + 164 * u) * (Math.PI / 180);
      const fold = Math.abs(((Math.min(1, Math.max(0, u)) * 13) % 1) * 2 - 1);
      const r = 5 + v * (24 - fold * 2);
      return [Math.cos(a) * r, 40 + Math.sin(a) * r, (fold - 0.5) * r * 0.16];
    };
    return lamp(WALL, { middle: 52, bulb: bulb(48, 18, 0, -10), cast: { side: 0.9 } }, [
      paper(sheet(at, 156, 12), colour, { pattern: [1, 13, 1, 0.5] }),
      coat(facing(disc(6, 0, 3), 0, 41, 1), hub, { shown: 0 }),
    ]);
  },
};

export const MODEL_NAMES = Object.keys(MODELS);

const built = new Map();

/** Bentuk sebuah produk. Warna di datanya ditulis "#rrggbb". */
export function shapeOf(model, options = {}) {
  const key = model + JSON.stringify(options);
  if (!built.has(key)) {
    const ready = Object.entries(options).map(([name, value]) => [
      name,
      typeof value === "string" && value[0] === "#" ? linear(value) : value,
    ]);
    built.set(key, MODELS[model](Object.fromEntries(ready)));
  }
  return built.get(key);
}

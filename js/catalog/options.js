// Semua pilihan di panel saring. Urutannya sama dengan urutan di layar.

export const KINDS = [
  ["gantung", "Gantung"],
  ["meja", "Meja"],
  ["lantai", "Lantai"],
  ["dinding", "Dinding"],
];

export const TONES = [
  ["putih", "Putih", "#f6f3ee"],
  ["kuning", "Kuning", "#ffcb2e"],
  ["jingga", "Jingga", "#ff8a35"],
  ["merah", "Merah", "#e9402f"],
  ["pink", "Pink", "#ff9dbb"],
  ["ungu", "Ungu", "#9a7cf0"],
  ["biru", "Biru", "#2f74e0"],
  ["hijau", "Hijau", "#35a673"],
  ["cokelat", "Cokelat", "#b1794a"],
  ["hitam", "Hitam", "#2b2b33"],
];

export const STUFFS = [
  ["kaca", "Kaca"],
  ["logam", "Logam"],
  ["kertas", "Kertas"],
  ["rotan", "Rotan"],
  ["kain", "Kain"],
  ["keramik", "Keramik"],
  ["kayu", "Kayu"],
  ["akrilik", "Akrilik"],
];

export const FEATURES = [
  ["redup", "Bisa diredupkan"],
  ["isi-ulang", "Isi ulang"],
  ["tahan-air", "Tahan air"],
];

export const SORTS = [
  ["unggulan", "Unggulan"],
  ["laris", "Paling laris"],
  ["terbaru", "Terbaru"],
  ["murah", "Termurah"],
  ["mahal", "Termahal"],
  ["terang", "Paling terang"],
];

const steps = (from, to, step) =>
  Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);
const ribu = (...values) => values.map((value) => value * 1000);

/** Titik perhentian tiap penggeser. Harga dirapatkan di bagian murah, tempat kebanyakan lampu berada. */
export const STOPS = {
  kelvin: steps(2200, 6500, 100),
  price: ribu(
    0,
    150,
    200,
    250,
    300,
    350,
    400,
    450,
    500,
    600,
    750,
    1000,
    1250,
    1500,
    2000,
    2500,
    3500,
  ),
  lumen: steps(0, 2400, 50),
};

export const RANGES = Object.fromEntries(
  Object.entries(STOPS).map(([group, stops]) => [group, { from: stops[0], to: stops.at(-1) }]),
);

/** Keadaan awal: tidak ada yang disaring, semua lampu menyala. */
export const NOTHING = Object.freeze({
  kind: [],
  tone: [],
  stuff: [],
  features: [],
  kelvin: [RANGES.kelvin.from, RANGES.kelvin.to],
  price: [RANGES.price.from, RANGES.price.to],
  lumen: [RANGES.lumen.from, RANGES.lumen.to],
  find: "",
  sort: "unggulan",
  page: 1,
});

export const PER_PAGE = 12;

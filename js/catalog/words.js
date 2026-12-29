// Angka dan sebutan yang dibaca orang.

const digits = new Intl.NumberFormat("id-ID");

/** Angka dengan titik ribuan: 1.876. */
export const number = (value) => digits.format(value);

export const price = (value) => `Rp ${number(value)}`;

/** Bentuk pendek untuk penggeser: "Rp 850 rb", "Rp 1,2 jt". */
export function shortPrice(value) {
  if (value >= 1e6) return `Rp ${number(Math.round(value / 1e4) / 100)} jt`;
  return value ? `Rp ${number(Math.round(value / 1000))} rb` : "Rp 0";
}

export const kelvin = (value) => `${value} K`;

/** Sebutan warna cahaya yang dipakai di kemasan lampu. */
export function lightName(value) {
  if (value < 2500) return "Lilin";
  if (value < 3300) return "Hangat";
  if (value < 4600) return "Netral";
  if (value < 5600) return "Putih";
  return "Siang hari";
}

export const kelvinText = (value) =>
  Array.isArray(value)
    ? `${value[0]} sampai ${value[1]} K, bisa diatur`
    : `${value} K, ${lightName(value).toLowerCase()}`;

/** Ruang keluarga yang nyaman butuh sekitar 150 lumen per meter persegi. */
export const LUMENS_PER_METRE = 150;

export const lampsNeeded = (long, wide, lumen) =>
  Math.max(1, Math.ceil((long * wide * LUMENS_PER_METRE) / lumen));

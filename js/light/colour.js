// Warna cahaya. Semua hitungan memakai RGB linear, sama seperti cahaya yang dijumlahkan di dunia nyata.

/** Warna bola lampu pada suhu tertentu (kelvin), terangnya selalu sama. */
export function warmth(kelvin) {
  const [r, g, b] = planck(kelvin);
  const [wr, wg, wb] = planck(4300); // mata kita ikut menyesuaikan diri, jadi tidak seoranye aslinya
  const lit = [r / wr ** 0.5, g / wg ** 0.5, b / wb ** 0.5];
  const bright = lit[0] * 0.2126 + lit[1] * 0.7152 + lit[2] * 0.0722;
  return lit.map((value) => value / bright);
}

// Titik pada garis Planck (pendekatan Krystek, 1985), diubah ke RGB linear.
function planck(t) {
  const u =
    (0.860117757 + 1.54118254e-4 * t + 1.28641212e-7 * t * t) /
    (1 + 8.42420235e-4 * t + 7.08145163e-7 * t * t);
  const v =
    (0.317398726 + 4.22806245e-5 * t + 4.20481691e-8 * t * t) /
    (1 - 2.89741816e-5 * t + 1.61456053e-7 * t * t);
  const sum = 2 * u - 8 * v + 4;
  const [x, y] = [(3 * u) / sum, (2 * v) / sum];
  const [X, Z] = [x / y, (1 - x - y) / y];
  return [
    3.2406 * X - 1.5372 - 0.4986 * Z,
    -0.9689 * X + 1.8758 + 0.0415 * Z,
    0.0557 * X - 0.204 + 1.057 * Z,
  ].map((value) => Math.max(0.012, value));
}

/** "#rrggbb" ke RGB linear. */
export const linear = (hex) =>
  [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });

/** RGB linear ke teks warna CSS, dengan pencahayaan yang sama seperti di kanvas. */
export const css = (rgb) =>
  `rgb(${rgb.map((value) => Math.round(255 * (1 - Math.exp(-value * 1.6)) ** (1 / 2.2))).join(" ")})`;

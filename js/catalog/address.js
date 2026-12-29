// Menyimpan semua pilihan di alamat halaman, supaya bisa dibagikan, ditandai, dan dimundurkan.
// Contoh: ?jenis=gantung.meja&harga=200000-750000&urut=murah&hal=2&dinding=pandan

import { FEATURES, KINDS, NOTHING, RANGES, SORTS, STUFFS, TONES } from "./options.js";

const LISTS = {
  kind: ["jenis", KINDS],
  tone: ["warna", TONES],
  stuff: ["bahan", STUFFS],
  features: ["fitur", FEATURES],
};
const SPANS = { kelvin: "kelvin", price: "harga", lumen: "lumen" };

const names = (options) => options.map(([value]) => value);

/** Teks alamat dari pilihan. Yang masih bawaan tidak ditulis. `extra` untuk hal di luar saringan. */
export function toAddress(choice, extra = {}) {
  const parts = [];
  for (const [group, [key]] of Object.entries(LISTS)) {
    if (choice[group].length) parts.push(`${key}=${choice[group].join(".")}`);
  }
  for (const [group, key] of Object.entries(SPANS)) {
    if (String(choice[group]) !== String(NOTHING[group])) {
      parts.push(`${key}=${choice[group].join("-")}`);
    }
  }
  const find = choice.find.trim().toWellFormed(); // emoji yang terpotong tidak bisa ditulis
  if (find) parts.push(`cari=${encodeURIComponent(find).replaceAll("%20", "+")}`);
  if (choice.sort !== NOTHING.sort) parts.push(`urut=${choice.sort}`);
  if (choice.page > 1) parts.push(`hal=${choice.page}`);
  for (const [key, value] of Object.entries(extra)) if (value) parts.push(`${key}=${value}`);
  return parts.length ? `?${parts.join("&")}` : "";
}

/** Pilihan dari alamat. Nilai yang tidak dikenal diabaikan, jadi tautan lama atau rusak tetap terbuka. */
export function fromAddress(text) {
  const query = new URLSearchParams(text);
  const choice = { ...NOTHING };
  for (const [group, [key, options]] of Object.entries(LISTS)) {
    const asked = (query.get(key) || "").split(".");
    choice[group] = names(options).filter((value) => asked.includes(value));
  }
  for (const [group, key] of Object.entries(SPANS)) {
    const found = /^(\d+)-(\d+)$/.exec(query.get(key) || "");
    if (!found) continue;
    const { from, to } = RANGES[group];
    const [low, high] = [+found[1], +found[2]].map((value) => Math.min(to, Math.max(from, value)));
    if (low <= high) choice[group] = [low, high];
  }
  choice.find = [...(query.get("cari") || "")].slice(0, 60).join("").trim();
  if (names(SORTS).includes(query.get("urut"))) choice.sort = query.get("urut");
  choice.page = Math.max(1, Number.parseInt(query.get("hal"), 10) || 1);
  return choice;
}

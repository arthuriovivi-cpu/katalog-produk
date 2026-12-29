// Penggeser dengan dua pegangan, dari dua <input type="range"> yang ditumpuk.

import { make } from "../dom.js";

/**
 * `stops` = nilai di tiap titik perhentian, jaraknya di layar selalu sama.
 * `format(nilai)` = tulisan di kedua ujungnya, `say([a, b])` = keterangan di sebelah judulnya.
 * `onSlide` dipanggil selama digeser, `onSet` setelah dilepas.
 */
export function makeRange({ name, stops, format, say, onSlide, onSet }) {
  const last = stops.length - 1;
  const input = (label, value) =>
    make("input", { type: "range", min: 0, max: last, value, "aria-label": label });
  const low = input(`${name} paling rendah`, 0);
  const high = input(`${name} paling tinggi`, last);
  const track = make("div", { class: "rentang" }, make("i", { class: "jalur" }), low, high);
  const [first, second] = [make("output"), make("output")];
  const note = make("span");
  // Alamat halaman boleh berisi angka apa saja. Pegangannya ditaruh di titik terdekat,
  // tapi angka aslinya tetap dipakai sampai pegangan itu digeser.
  const exact = new Map();
  const value = () => [low, high].map((thumb) => exact.get(thumb) ?? stops[thumb.value]);

  function paint() {
    track.style.setProperty("--a", low.value / last);
    track.style.setProperty("--b", high.value / last);
    // Kalau keduanya mentok di kanan, pegangan kiri yang harus bisa diambil.
    low.style.zIndex = low.value / last > 0.92 ? 3 : 2;
    [first.value, second.value] = value().map(format);
    low.setAttribute("aria-valuetext", first.value);
    high.setAttribute("aria-valuetext", second.value);
    if (say) note.textContent = say(value());
  }
  const nearest = (asked) =>
    stops.reduce(
      (best, stop, i) => (Math.abs(stop - asked) < Math.abs(stops[best] - asked) ? i : best),
      0,
    );

  function release(thumb) {
    exact.delete(thumb);
    const [a, b] = value();
    if (a > b) exact.clear();
  }

  for (const thumb of [low, high]) {
    thumb.addEventListener("input", () => {
      if (thumb === low) low.value = Math.min(+low.value, +high.value);
      else high.value = Math.max(+low.value, +high.value);
      release(thumb);
      paint();
      onSlide(value());
    });
    thumb.addEventListener("change", () => onSet(value()));
  }
  // Mengetuk jalurnya memindahkan pegangan terdekat.
  track.addEventListener("pointerdown", (event) => {
    if (event.target instanceof HTMLInputElement) return;
    const box = track.getBoundingClientRect();
    const asked = ((event.clientX - box.left - 13) / (box.width - 26)) * last;
    const thumb = Math.abs(asked - low.value) < Math.abs(asked - high.value) ? low : high;
    thumb.value = asked;
    release(thumb);
    thumb.focus({ preventScroll: true });
    paint();
    onSet(value());
    event.preventDefault();
  });

  paint();
  return {
    track,
    note,
    outputs: make("div", { class: "nilai" }, first, second),
    set([a, b]) {
      [low.value, high.value] = [nearest(a), nearest(b)];
      exact.set(low, a).set(high, b);
      paint();
    },
  };
}

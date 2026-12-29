// Meja lampu: panel saring di bawah layar. Setiap perubahan langsung terlihat di dinding.

import { countOptions, spread } from "../catalog/filter.js";
import { FEATURES, KINDS, NOTHING, STOPS, STUFFS, TONES } from "../catalog/options.js";
import { kelvin, lightName, shortPrice } from "../catalog/words.js";
import { $, $$, calm, icon, make } from "../dom.js";
import { warmth } from "../light/colour.js";
import { makeRange } from "./range.js";

export class Desk {
  #choice = NOTHING;
  #ranges = {};
  #options = {};

  /**
   * `onTry(pilihan | null)` = coba dulu di dinding, `onPick(pilihan, asal)` = benar-benar dipakai.
   * `asal` diisi untuk penggeser, karena panah papan ketik mengubahnya berkali-kali.
   */
  constructor(root, { lamps, onTry, onPick }) {
    Object.assign(this, { root, lamps, onTry, onPick });
    this.#toggles("kind", $("#jenis"), KINDS, ([value, label]) => [icon(value, 28), label]);
    this.#toggles("tone", $("#warna"), TONES, ([, label, hex]) => [
      make("i", { class: "titik", style: `--titik:${hex}` }),
      make("span", { class: "sr" }, label),
    ]);
    this.#toggles("stuff", $("#bahan"), STUFFS, ([, label]) => [label]);
    this.#toggles("features", $("#fitur"), FEATURES, ([, label]) => [label]);
    this.#range("kelvin", $("#cahaya"), "Warna cahaya", {
      format: lightName,
      say: ([low, high]) => `${low}–${kelvin(high)}`,
    });
    this.#range("price", $("#harga"), "Harga", { format: shortPrice });
    this.#range("lumen", $("#terang"), "Terang", { format: (value) => `${value} lumen` });
    this.bars = STOPS.price.slice(1).map(() => make("i"));
    $("#harga .rentang").prepend(
      make("div", { class: "grafik", "aria-hidden": "true" }, ...this.bars),
    );

    const stops = [2200, 2700, 3300, 4000, 5000, 6500].map((value) => {
      const colour = warmth(value);
      const top = Math.max(...colour);
      const [r, g, b] = colour.map((part) => Math.round(255 * (part / top) ** (1 / 2.2)));
      return `rgb(${r} ${g} ${b}) ${((value - 2200) / 4300) * 100}%`;
    });
    root.style.setProperty("--kelvin", `linear-gradient(90deg, ${stops.join(", ")})`);

    this.opener = $("#buka-meja");
    this.opener.addEventListener("click", () => this.open(!this.isOpen));
    $("#selesai").addEventListener("click", () => this.open(false));
    for (const button of $$(".semua")) button.addEventListener("click", () => this.reset());
    root.addEventListener("submit", (event) => event.preventDefault());
    new ResizeObserver(() => this.#fold()).observe(root);
    addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !this.isOpen || document.querySelector("dialog[open]")) return;
      this.open(false);
      this.opener.focus();
    });
    addEventListener("pointerdown", (event) => {
      if (this.isOpen && !root.contains(event.target)) this.open(false);
    });
  }

  get isOpen() {
    return this.root.classList.contains("buka");
  }

  open(yes) {
    this.root.classList.toggle("buka", yes);
    this.opener.setAttribute("aria-expanded", yes);
    this.root.scrollTop = 0;
    this.#fold();
    if (yes && innerWidth < 800) {
      // Sisakan satu baris lampu di atas panel, supaya perubahannya kelihatan.
      const top = $("#rak").getBoundingClientRect().top + scrollY - 6;
      scrollTo({ top, behavior: calm.matches ? "auto" : "smooth" });
    }
  }

  /** Yang tersembunyi di bawah tepi layar tidak ikut dibaca atau dilewati tombol Tab. */
  #fold() {
    const edge = this.opener.offsetTop + this.opener.offsetHeight;
    for (const part of $$(".bagian, #ujung", this.root)) {
      part.inert = !this.isOpen && part.offsetTop >= edge;
    }
  }

  reset() {
    const { find, sort } = this.#choice;
    this.onPick({ ...NOTHING, sort, find: find && "" });
  }

  #toggled(group, value) {
    const chosen = this.#choice[group];
    const next = chosen.includes(value)
      ? chosen.filter((other) => other !== value)
      : [...chosen, value];
    return { ...this.#choice, [group]: next, page: 1 };
  }

  #toggles(group, box, options, draw) {
    this.#options[group] = {};
    for (const option of options) {
      const [value] = option;
      const input = make("input", { type: "checkbox", name: group, value });
      const count = make("small");
      const label = make(
        "label",
        { class: "pilih", title: group === "tone" ? option[1] : null },
        input,
        ...draw(option),
        count,
      );
      input.addEventListener("change", () => this.onPick(this.#toggled(group, value)));
      label.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "mouse" && !input.disabled)
          this.onTry(this.#toggled(group, value));
      });
      label.addEventListener(
        "pointerleave",
        (event) => event.pointerType === "mouse" && this.onTry(null),
      );
      this.#options[group][value] = { input, count };
      box.append(label);
    }
  }

  #range(group, box, name, { format, say }) {
    const range = makeRange({
      name,
      stops: STOPS[group],
      format,
      say,
      onSlide: (value) => {
        this.onTry({ ...this.#choice, [group]: value });
        if (group === "price") this.#lightBars(value);
      },
      onSet: (value) => this.onPick({ ...this.#choice, [group]: value, page: 1 }, group),
    });
    this.#ranges[group] = range;
    if (say) $("legend", box).append(range.note);
    box.append(range.track, range.outputs);
  }

  #lightBars([low, high]) {
    this.bars.forEach((bar, i) => {
      bar.classList.toggle("nyala", STOPS.price[i] >= low && STOPS.price[i + 1] <= high);
    });
  }

  render(choice, { found, active }) {
    this.#choice = choice;
    const counts = countOptions(this.lamps, choice);
    for (const [group, options] of Object.entries(this.#options)) {
      for (const [value, { input, count }] of Object.entries(options)) {
        const number = counts[group][value];
        input.checked = choice[group].includes(value);
        input.disabled = !number && !input.checked;
        count.textContent = number;
      }
    }
    for (const [group, range] of Object.entries(this.#ranges)) range.set(choice[group]);
    const heights = spread(this.lamps, choice, "price", STOPS.price);
    const top = Math.max(1, ...heights);
    this.bars.forEach((bar, i) => bar.style.setProperty("--isi", heights[i] / top));
    this.#lightBars(choice.price);

    $("#jumlah-saring").textContent = active || "";
    $("#selesai").textContent = found ? `Lihat ${found} lampu` : "Tidak ada yang cocok";
    for (const button of $$(".semua")) button.hidden = !active;
  }
}

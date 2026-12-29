// Menyatukan semuanya: pilihan di alamat, meja saring di bawah, dan lampu di dinding.

import { fromAddress, toAddress } from "./catalog/address.js";
import { activeGroups, arrange, loosen, matches, paginate, search } from "./catalog/filter.js";
import { NOTHING, SORTS } from "./catalog/options.js";
import { PRODUCTS } from "./catalog/products.js";
import { $, calm, make } from "./dom.js";
import { PAINTS } from "./light/room.js";
import { Closeup } from "./ui/closeup.js";
import { Cord } from "./ui/cord.js";
import { Desk } from "./ui/desk.js";
import { Garland } from "./ui/garland.js";
import { Rack } from "./ui/rack.js";

const GROUP_NAMES = {
  kind: "jenis",
  tone: "warna lampu",
  stuff: "bahan",
  features: "fitur",
  kelvin: "warna cahaya",
  price: "harga",
  lumen: "terang",
  find: "kata pencarian",
};

const root = document.documentElement;
let choice = fromAddress(location.search);
let look = readLook(); // cat dinding dan siang/malam
let opened = readLamp();

function readLook() {
  const query = new URLSearchParams(location.search);
  const paint = PAINTS.find(([name]) => name === query.get("dinding")) || PAINTS[0];
  return { paint: paint[0], day: query.get("suasana") === "siang" };
}

function readLamp() {
  const id = new URLSearchParams(location.search).get("lampu");
  return PRODUCTS.find((lamp) => lamp.id === id) || null;
}

const extras = (lamp) => ({
  dinding: look.paint === PAINTS[0][0] ? "" : look.paint,
  suasana: look.day ? "siang" : "",
  lampu: lamp?.id,
});
const hrefOf = (lamp) => toAddress(choice, extras(lamp)) || location.pathname;
const pageHref = (page) => toAddress({ ...choice, page }, extras()) || location.pathname;

// ---- Bagian-bagian halaman ----

let found = []; // hasil saringan
let matching = 0; // banyaknya yang cocok, termasuk saat baru dicoba dengan kursor
let glow = 0; // seberapa menyala lampu-lampunya sekarang
let awake = false; // lampunya sudah pernah menyala sejak halaman dibuka

/** Makin banyak lampu yang menyala, makin tebal dan lebar namanya. Sebelum menyala namanya "Pet". */
function brighten() {
  awake ||= glow > 0.35;
  const share = Math.sqrt(matching / PRODUCTS.length) * glow;
  $("#kepala").style.setProperty("--nyala", share.toFixed(3));
  $("#kata").textContent = awake && found.length ? "Byar" : "Pet";
}

const rack = new Rack({
  list: $("#rak"),
  wall: $("#tembok"),
  hrefOf,
  onLight(light) {
    if (Math.abs(light - glow) < 0.01) return;
    glow = light;
    brighten();
  },
});
const allDark = () => false;
if (!rack.works) root.classList.add("tanpa-webgl");
rack.onLost = () => {
  root.classList.add("tanpa-webgl");
  if (opened) closeup.open(opened); // rinciannya ikut beralih ke gambar jadi
};

const desk = new Desk($("#meja"), {
  lamps: PRODUCTS,
  onTry(next) {
    const rest = found.length ? null : allDark;
    rack.preview(next ? (lamp) => matches(lamp, next) : rest, (next || choice).kelvin);
    count(next ? search(PRODUCTS, next).length : found.length);
  },
  onPick: (next, source) => change(next, { source }),
});

const garland = new Garland($("#untaian"), {
  hrefOf: pageHref,
  onPage(page) {
    const from = Math.sign(page - choice.page);
    if (!from) return;
    garland.sway(from);
    change({ ...choice, page }, { from });
    const top = $("#toko").getBoundingClientRect().top + scrollY - 12;
    if (scrollY > top) scrollTo({ top, behavior: calm.matches ? "auto" : "smooth" });
  },
});

let leaving = false;
const closeup = new Closeup($("#dekat"), {
  rack,
  lamps: PRODUCTS,
  hrefOf,
  onClose: () => {
    if (leaving) return; // klik ganda jangan sampai mundur dua kali
    if (!history.state?.inside) return openLamp(null, "ganti");
    leaving = true;
    setTimeout(() => (leaving = false), 700);
    history.back();
  },
  onSwitch: (lamp) => openLamp(lamp, "ganti"),
  onCopy: copyLink,
});

const cord = new Cord($("#tali"), {
  onPull() {
    look = { ...look, day: !look.day };
    dress();
    remember("ganti");
  },
});

// ---- Menampilkan ----

function count(number) {
  matching = number;
  brighten();
  const word = make("span", { class: "lebar" }, "lampu ");
  const end = number ? "menyala" : "cocok";
  $("#hitungan").replaceChildren(make("b", {}, String(number)), " ", word, end);
}

function render({ from = 0 } = {}) {
  found = arrange(search(PRODUCTS, choice), choice.sort);
  const { pages, page, shown } = paginate(found, choice.page);
  choice = { ...choice, page };
  $("#toko").dataset.isi = shown.length > 6 ? "penuh" : shown.length === 5 ? 6 : shown.length;
  const nearest = renderEmpty();
  rack.show(nearest || shown, { from });
  rack.preview(nearest && allDark, choice.kelvin);
  desk.render(choice, { found: found.length, active: activeGroups(choice).length });
  garland.render(pages, page);
  count(found.length);
  $("#urut").value = choice.sort;
  if ($("#cari").value.trim() !== choice.find) $("#cari").value = choice.find;
}

/** Tidak ada yang cocok: tawarkan jalan keluar, dan pajang sebaris lampu terdekat yang padam. */
function renderEmpty() {
  const empty = !found.length;
  root.classList.toggle("padam", empty);
  $("#kosong").hidden = !empty;
  $("#rak").inert = empty;
  if (!empty) return null;
  const word = choice.find;
  $("#kosong h2").textContent = word
    ? `Tidak ada lampu untuk “${word}”`
    : "Tidak ada lampu yang cocok";
  // Kalau yang dipakai cuma satu saringan, melonggarkannya sama saja dengan menyalakan semua.
  const ways = activeGroups(choice).length > 1 ? loosen(PRODUCTS, choice).slice(0, 3) : [];
  $("#kosong p").hidden = $("#kosong ul").hidden = !ways.length;
  $("#kosong ul").replaceChildren(
    ...ways.map(({ group, count: number }) =>
      make(
        "li",
        {},
        make(
          "button",
          {
            type: "button",
            onclick: () => change({ ...choice, [group]: NOTHING[group], page: 1 }),
          },
          `Lepas ${GROUP_NAMES[group]}`,
          make("small", {}, `${number} lampu`),
        ),
      ),
    ),
  );
  const looser = ways[0] ? { ...choice, [ways[0].group]: NOTHING[ways[0].group] } : NOTHING;
  rack.measure();
  return search(PRODUCTS, looser).slice(0, rack.columns);
}

/** Cat dinding dan suasana. `at` = titik asal sebaran catnya. */
function dress({ at, now } = {}) {
  const [, , hex, dusk, noon] = PAINTS.find(([name]) => name === look.paint);
  root.style.setProperty("--cat", hex);
  root.style.setProperty("--rak", look.day ? noon : dusk);
  root.dataset.cat = look.paint;
  root.dataset.suasana = look.day ? "siang" : "malam";
  $('meta[name="theme-color"]').content = look.day ? hex : dusk;
  const other = look.day ? "Malam" : "Siang";
  $("#tali").setAttribute("aria-label", `Ganti ke ${other.toLowerCase()}`);
  $("#tali span").textContent = other;
  $(`#cat input[value="${look.paint}"]`).checked = true;
  rack.setPaint(hex, at);
  rack.setDay(look.day, now);
  rack.relink();
  garland.relink();
}

// ---- Alamat halaman ----

function remember(how) {
  const address = toAddress(choice, extras(opened)) || location.pathname;
  if (how === "baru") history.pushState({ inside: Boolean(opened) }, "", address);
  else history.replaceState(history.state, "", address);
}

let last = { source: "", time: 0 };

/**
 * Pilihan baru: tampilkan, lalu simpan di alamat. Perubahan beruntun dari `source` yang sama
 * (mengetik, atau menahan panah di penggeser) dihitung satu langkah mundur.
 */
function change(next, { from, source = "" } = {}) {
  const now = performance.now();
  const same = source && source === last.source && (source === "find" || now - last.time < 1200);
  last = { source, time: now };
  clearTimeout(typing);
  choice = next;
  render({ from });
  remember(same ? "ganti" : "baru");
}

function retitle() {
  document.title = opened ? `${opened.name}, Byar` : "Byar, katalog lampu";
}

function openLamp(lamp, how = "baru") {
  if (lamp === opened) return;
  const act = () => {
    if (lamp) closeup.open(lamp);
    else closeup.close();
  };
  const card = rack.lamps.find(({ product }) => product === (lamp || opened));
  opened = lamp;
  retitle();
  if (how !== "mundur") remember(how);
  if (!document.startViewTransition || calm.matches || !card) {
    act();
    return;
  }
  // Lampu di rak membesar menjadi lampu di rinciannya, dan sebaliknya.
  const [small, big] = [card.body, closeup.body];
  const [before, after] = lamp ? [small, big] : [big, small];
  before.style.viewTransitionName = "lampu";
  const motion = document.startViewTransition(() => {
    before.style.viewTransitionName = "";
    act();
    after.style.viewTransitionName = "lampu";
  });
  motion.ready.catch(() => {}); // dibuka lalu langsung ditutup: peralihannya batal, tidak apa-apa
  motion.finished.catch(() => {}).then(() => (after.style.viewTransitionName = ""));
}

// Escape yang ditekan selagi rinciannya baru mau terbuka tetap dihitung.
addEventListener("keydown", (event) => {
  if (event.key === "Escape" && opened && !closeup.isOpen) closeup.onClose();
});

async function copyLink() {
  const button = $("#salin");
  try {
    await navigator.clipboard.writeText(location.href);
    button.textContent = "Tautan tersalin";
  } catch {
    button.textContent = "Salin dari kolom alamat ya";
  }
  setTimeout(() => (button.textContent = "Salin tautan"), 2200);
}

addEventListener("popstate", () => {
  leaving = false;
  last = { source: "", time: 0 };
  choice = fromAddress(location.search);
  look = readLook();
  const lamp = readLamp();
  dress();
  render();
  if (lamp !== opened) openLamp(lamp, "mundur");
});

// ---- Kepala halaman ----

$("#rak").addEventListener("click", (event) => {
  const card = event.target.closest(".lampu");
  if (!card || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey) return;
  event.preventDefault();
  openLamp(PRODUCTS.find(({ id }) => id === card.dataset.id));
});

// Yang difokuskan lewat papan ketik jangan sampai tertutup meja saring.
$("#toko").addEventListener("focusin", ({ target }) => {
  if (!target.matches(":focus-visible")) return;
  const covered = target.getBoundingClientRect().bottom - $("#meja").getBoundingClientRect().top;
  if (covered > 0) scrollBy(0, covered + 8);
});

$(".lewati").addEventListener("click", (event) => {
  event.preventDefault();
  $("#jenis input").focus();
});

$("#urut").append(...SORTS.map(([value, label]) => make("option", { value }, label)));
$("#urut").addEventListener("change", (event) =>
  change({ ...choice, sort: event.target.value, page: 1 }),
);

let typing = 0;
$("#cari").addEventListener("input", (event) => {
  clearTimeout(typing);
  const find = event.target.value.trim();
  typing = setTimeout(() => {
    if (find !== choice.find) change({ ...choice, find, page: 1 }, { source: "find" });
  }, 180);
});
$("#cari").form?.addEventListener("submit", (event) => event.preventDefault());

$("#cat").append(
  ...PAINTS.map(([value, label, hex]) =>
    make(
      "label",
      { title: label, style: `--titik:${hex}` },
      make("input", { type: "radio", name: "cat", value }),
      make("span", { class: "sr" }, label),
    ),
  ),
);
$("#cat").addEventListener("change", (event) => {
  look = { ...look, paint: event.target.value };
  const box = event.target.parentElement.getBoundingClientRect();
  dress({ at: [box.left + box.width / 2 + scrollX, box.top + box.height / 2 + scrollY] });
  remember("ganti");
});

dress({ now: true });
render();
remember("ganti");
if (opened) closeup.open(opened);
retitle();
root.dataset.ready = "";
rack.prepare(arrange(PRODUCTS, choice.sort));
document.fonts.ready.then(() => rack.measure());
if (!calm.matches) setTimeout(() => cord.tug(12), 1600);

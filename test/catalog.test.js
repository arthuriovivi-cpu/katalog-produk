import assert from "node:assert/strict";
import { test } from "node:test";

import { fromAddress, toAddress } from "../js/catalog/address.js";
import {
  activeGroups,
  arrange,
  countOptions,
  loosen,
  matches,
  paginate,
  search,
  spread,
} from "../js/catalog/filter.js";
import { NOTHING } from "../js/catalog/options.js";
import { kelvinText, lampsNeeded, price, shortPrice } from "../js/catalog/words.js";

const lamp = (id, more) => ({
  id,
  name: id,
  kind: "meja",
  stuff: "kaca",
  tone: "merah",
  kelvin: 2700,
  lumen: 500,
  price: 300000,
  features: [],
  sold: 10,
  since: "2026-01-01",
  note: "",
  ...more,
});

const LAMPS = [
  lamp("jamur", { features: ["redup"] }),
  lamp("tudung", { kind: "gantung", stuff: "logam", tone: "biru", price: 700000, sold: 90 }),
  lamp("lampion", { kind: "gantung", stuff: "kertas", kelvin: [2700, 6500], lumen: 900 }),
  lamp("baca", { stuff: "logam", kelvin: 4000, features: ["redup", "isi-ulang"], price: 150000 }),
  lamp("gerhana", { kind: "dinding", stuff: "logam", tone: "pink", since: "2026-12-01" }),
];
const ids = (lamps) => lamps.map(({ id }) => id).join(" ");
const pick = (more) => ({ ...NOTHING, ...more });

test("tanpa pilihan, semua lampu cocok", () => {
  assert.equal(search(LAMPS, NOTHING).length, LAMPS.length);
  assert.deepEqual(activeGroups(NOTHING), []);
});

test("dalam satu kelompok cukup salah satu, antarkelompok harus semua", () => {
  assert.equal(
    ids(search(LAMPS, pick({ kind: ["gantung", "dinding"] }))),
    "tudung lampion gerhana",
  );
  assert.equal(
    ids(search(LAMPS, pick({ kind: ["gantung", "dinding"], stuff: ["logam"] }))),
    "tudung gerhana",
  );
});

test("fitur harus dipunyai semuanya", () => {
  assert.equal(ids(search(LAMPS, pick({ features: ["redup"] }))), "jamur baca");
  assert.equal(ids(search(LAMPS, pick({ features: ["redup", "isi-ulang"] }))), "baca");
});

test("lampu yang warnanya bisa diatur cocok kalau rentangnya bersinggungan", () => {
  assert.equal(ids(search(LAMPS, pick({ kelvin: [5000, 6500] }))), "lampion");
  assert.equal(ids(search(LAMPS, pick({ kelvin: [3500, 4500] }))), "lampion baca");
});

test("batas harga ikut dihitung", () => {
  assert.equal(ids(search(LAMPS, pick({ price: [150000, 300000] }))), "jamur lampion baca gerhana");
});

test("pencarian mencocokkan semua kata, tanpa peduli huruf besar atau aksen", () => {
  assert.equal(ids(search(LAMPS, pick({ find: "GANTUNG logam" }))), "tudung");
  assert.equal(ids(search(LAMPS, pick({ find: "lampú meja" }))), "jamur baca");
  assert.equal(search(LAMPS, pick({ find: "  " })).length, LAMPS.length);
  assert.equal(ids(search(LAMPS, pick({ find: "isi ulang" }))), "baca");
});

test("angka di pilihan = hasil kalau pilihan itu yang ditekan", () => {
  const choice = pick({ kind: ["gantung"], features: ["redup"] });
  const counts = countOptions(LAMPS, choice);
  assert.equal(counts.kind.meja, 2); // kelompoknya sendiri tidak ikut membatasi
  assert.equal(counts.kind.gantung, 0);
  assert.equal(countOptions(LAMPS, pick({ features: ["redup"] })).features["isi-ulang"], 1);
  assert.equal(counts.stuff.logam, 0);
});

test("grafik harga tidak dibatasi oleh pilihan harganya sendiri", () => {
  const bars = spread(LAMPS, pick({ price: [0, 100000] }), "price", [0, 200000, 500000, 3500000]);
  assert.deepEqual(bars, [1, 3, 1]);
});

test("mengurutkan tidak mengubah daftar aslinya", () => {
  assert.equal(ids(arrange(LAMPS, "murah")), "baca jamur lampion gerhana tudung");
  assert.equal(ids(arrange(LAMPS, "laris")).split(" ")[0], "tudung");
  assert.equal(ids(arrange(LAMPS, "terbaru")).split(" ")[0], "gerhana");
  assert.equal(ids(arrange(LAMPS, "terang")).split(" ")[0], "lampion");
  assert.equal(ids(arrange(LAMPS, "unggulan")), ids(LAMPS));
});

test("nomor halaman yang kelewatan kembali ke yang terakhir", () => {
  const many = Array.from({ length: 30 }, (_, i) => lamp(`l${i}`));
  assert.deepEqual(
    [1, 3, 9, 0].map((page) => {
      const { page: now, pages, shown } = paginate(many, page);
      return [now, pages, shown.length];
    }),
    [
      [1, 3, 12],
      [3, 3, 6],
      [3, 3, 6],
      [1, 3, 12],
    ],
  );
  assert.deepEqual(paginate([], 1), { pages: 1, page: 1, shown: [] });
});

test("kalau kosong, disarankan kelompok yang paling membantu", () => {
  const choice = pick({ kind: ["dinding"], stuff: ["kaca"], features: ["redup"] });
  assert.equal(search(LAMPS, choice).length, 0);
  assert.deepEqual(loosen(LAMPS, choice), [{ group: "kind", count: 1 }]);
});

test("alamat bisa bolak-balik tanpa kehilangan apa pun", () => {
  const choice = pick({
    kind: ["gantung", "meja"],
    tone: ["pink"],
    stuff: ["kaca", "akrilik"],
    features: ["isi-ulang"],
    kelvin: [2700, 4000],
    price: [200000, 900000],
    lumen: [300, 2400],
    find: "bola & kaca 100%",
    sort: "murah",
    page: 3,
  });
  const text = toAddress(choice, { dinding: "pandan", lampu: "" });
  assert.deepEqual(fromAddress(text), choice);
  assert.match(text, /^\?jenis=gantung\.meja&warna=pink&bahan=kaca\.akrilik&fitur=isi-ulang&/);
  assert.match(text, /harga=200000-900000/);
  assert.match(text, /&dinding=pandan$/);
  assert.equal(toAddress(NOTHING), "");
});

test("alamat yang rusak tidak merusak halaman", () => {
  assert.deepEqual(fromAddress("?jenis=pesawat&harga=9-1&kelvin=abc&urut=acak&hal=-4"), NOTHING);
  assert.deepEqual(fromAddress("?harga=100000-99999999").price, [100000, 3500000]);
  assert.deepEqual(fromAddress("?jenis=meja.gantung").kind, ["gantung", "meja"]);
  assert.equal(fromAddress("?hal=2abc").page, 2);
});

test("emoji di ujung kata pencarian tidak merusak alamat", () => {
  const long = `${"a".repeat(59)}😀b`;
  const { find } = fromAddress(`?cari=${encodeURIComponent(long)}`);
  assert.equal(find, `${"a".repeat(59)}😀`);
  assert.equal(fromAddress(toAddress(pick({ find }))).find, find);
  assert.doesNotThrow(() => toAddress(pick({ find: "lampu \ud83d" })));
});

test("harga dan warna cahaya dibaca seperti di toko", () => {
  assert.equal(price(1249000), "Rp 1.249.000");
  assert.equal(shortPrice(0), "Rp 0");
  assert.equal(shortPrice(850000), "Rp 850 rb");
  assert.equal(shortPrice(1250000), "Rp 1,25 jt");
  assert.equal(kelvinText(2700), "2700 K, hangat");
  assert.equal(kelvinText([2700, 6500]), "2700 sampai 6500 K, bisa diatur");
});

test("jumlah lampu untuk sebuah kamar", () => {
  assert.equal(lampsNeeded(3, 3, 1350), 1);
  assert.equal(lampsNeeded(3, 4, 640), 3);
});

test("lampu tanpa kecocokan harga tetap bisa dicari tanpa kelompok harga", () => {
  assert.equal(matches(LAMPS[1], pick({ price: [0, 100000] }), "price"), true);
});

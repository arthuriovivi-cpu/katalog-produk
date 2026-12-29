// Dinding toko: menaruh lampu di rak, memindahkannya dengan mulus, dan menyuruh cahayanya bergerak.

import { linear } from "../light/colour.js";
import { Lamp, shownKelvin } from "../light/lamp.js";
import { shapeOf } from "../light/models.js";
import { makeLampPainter } from "../light/lamp-painter.js";
import { roomLight } from "../light/room.js";
import { makeWallPainter } from "../light/wall-painter.js";
import { price } from "../catalog/words.js";
import { calm, make } from "../dom.js";
import { handle } from "./handle.js";

const WIDE = 68; // lebar kanvas satu lampu, dalam satuan bentuk
const FOOT = 5; // ruang di bawah rak
const HEAD = 3; // ruang di atas rel

export class Rack {
  #lamps = new Map(); // yang sedang dipajang
  #leaving = new Set();
  #last = 0;
  #frame = 0;
  #day = { now: 0, goal: 0 };
  #paint;
  #wash = null; // cat baru yang sedang menyebar
  #kelvin;

  /**
   * `hrefOf(lamp)` memberi alamat rincian. `onLight(terang)` dipanggil tiap gambar baru dengan
   * terang rata-rata lampu yang seharusnya menyala, 0 sampai 1.
   */
  constructor({ list, wall, hrefOf, onLight }) {
    this.list = list;
    this.wall = wall;
    this.pen = wall.getContext("2d");
    this.hrefOf = hrefOf;
    this.onLight = onLight;
    this.lampPainter = makeLampPainter();
    this.wallPainter = this.lampPainter && makeWallPainter();
    for (const painter of [this.lampPainter, this.wallPainter]) {
      painter?.canvas.addEventListener("webglcontextlost", () => this.#useImages());
    }
    this.measure();
    new ResizeObserver(() => this.measure()).observe(wall.parentElement);
    this.#listen();
  }

  get works() {
    return Boolean(this.wallPainter);
  }

  /** Tanpa WebGL, atau kartu grafisnya menyerah: pakai gambar yang sudah dilukis sebelumnya. */
  #useImages() {
    if (!this.works) return;
    this.lampPainter = this.wallPainter = null;
    for (const lamp of this.#lamps.values()) {
      const image = this.#body(lamp.product);
      lamp.body.replaceWith(image);
      lamp.body = image;
      lamp.link.style.transform = "";
    }
    this.measure();
    this.onLost?.();
  }

  #body({ id }) {
    if (this.works) return make("canvas", { class: "badan", "aria-hidden": "true" });
    return make("img", { class: "badan", src: `gambar/${id}.webp`, alt: "", loading: "lazy" });
  }

  get lamps() {
    return [...this.#lamps.values()];
  }

  // ---- Isi rak ----

  /** Ganti isi rak. `from` = arah datangnya lampu baru: -1 kiri, 1 kanan, 0 di tempat. */
  show(products, { from = 0, strike = true } = {}) {
    const old = new Map([...this.#lamps].map(([id, lamp]) => [id, this.#spotOf(lamp)]));
    const before = this.scale;
    const focus = document.activeElement?.closest?.(".lampu")?.dataset.id;
    const next = new Map();
    products.forEach((product, i) => {
      const lamp = this.#lamps.get(product.id) || this.#hang(product);
      next.set(product.id, lamp);
      if (this.list.children[i] !== lamp.element) {
        this.list.insertBefore(lamp.element, this.list.children[i] || null);
      }
      lamp.link.href = this.hrefOf(product);
    });
    for (const [id, lamp] of this.#lamps)
      if (!next.has(id)) this.#takeDown(lamp, old.get(id), from);
    this.#lamps = next;
    this.measure();

    products.forEach((product, i) => {
      const lamp = next.get(product.id);
      const was = old.get(product.id);
      if (was) {
        const now = this.#spotOf(lamp);
        if (!calm.matches) {
          lamp.shift.x += was.x - now.x;
          lamp.shift.y += was.floor - now.floor;
          lamp.zoom *= before / this.scale;
          lamp.wait = Math.max(lamp.wait, i * 0.012);
        }
        lamp.turn(1, 0);
        return;
      }
      lamp.element.classList.add("baru");
      lamp.element.addEventListener("animationend", () => lamp.element.classList.remove("baru"), {
        once: true,
      });
      if (calm.matches) lamp.glow = lamp.goal = 1;
      else {
        if (from) lamp.shift.x = from * (120 + i * 9);
        else if (lamp.hangs) lamp.shift.y = -46;
        if (strike) lamp.turn(1, 0.12 + (from ? i * 0.035 : Math.random() * 0.5));
        lamp.push((Math.random() - 0.5) * 1.6);
      }
    });
    if (focus && next.has(focus)) next.get(focus).link.focus({ preventScroll: true });
    if (!this.works) this.onLight(1);
    this.wake();
  }

  /** Buat bentuk lampu lain satu per satu selagi diam, supaya ganti halaman tidak tersendat. */
  prepare([product, ...others]) {
    if (!product || !this.works) return;
    const idle = !this.#frame;
    if (idle) shapeOf(product.model, product.options);
    setTimeout(() => this.prepare(idle ? others : [product, ...others]), idle ? 24 : 300);
  }

  /** Alamat rincian ikut berubah kalau cat atau suasananya berubah. */
  relink() {
    for (const { link, product } of this.#lamps.values()) link.href = this.hrefOf(product);
  }

  #hang(product) {
    const lamp = new Lamp(product);
    lamp.body = this.#body(product);
    lamp.label = make(
      "span",
      { class: "label" },
      make("b", {}, product.name),
      make("span", { class: "harga" }, price(product.price)),
    );
    lamp.link = make("a", { class: "isi", draggable: "false" }, lamp.body, lamp.label);
    lamp.element = make(
      "li",
      { class: "lampu", "data-id": product.id, "data-kind": product.kind },
      lamp.link,
    );
    lamp.kelvin = shownKelvin(product.kelvin, this.#kelvin);
    return lamp;
  }

  #takeDown(lamp, spot, from) {
    const { element } = lamp;
    element.classList.add("pergi");
    element.setAttribute("aria-hidden", "true");
    element.inert = true;
    // Tetap di tempat lamanya selagi yang lain bergeser.
    Object.assign(element.style, {
      left: `${spot.x - this.left - lamp.cell / 2}px`,
      top: `${spot.floor - this.top - (this.bay - this.board * 0.45)}px`,
      width: `${lamp.cell}px`,
    });
    lamp.home = { ...spot };
    lamp.shift = { x: 0, y: 0, vx: from * -900, vy: 0 };
    lamp.turn(0);
    this.#leaving.add(lamp);
    setTimeout(
      () => {
        this.#leaving.delete(lamp);
        element.remove();
        this.wake();
      },
      calm.matches ? 0 : 340,
    );
  }

  #spotOf = (lamp) => ({ x: lamp.home.x + lamp.shift.x, floor: lamp.home.floor + lamp.shift.y });

  /** Baca ulang tata letaknya. */
  measure() {
    const style = getComputedStyle(this.list);
    this.bay = parseFloat(style.getPropertyValue("--ruang"));
    this.strip = parseFloat(style.getPropertyValue("--papan"));
    this.columns = style.gridTemplateColumns.split(" ").length;
    this.board = Math.max(8, this.bay * 0.04);
    this.scale = this.bay / 100;
    this.sharp = Math.min(2, devicePixelRatio || 1);
    const frame = this.wall.parentElement.getBoundingClientRect();
    const box = this.list.getBoundingClientRect();
    [this.left, this.top] = [box.left - frame.left, box.top - frame.top];
    for (const lamp of this.#lamps.values()) {
      const { offsetLeft, offsetTop, offsetWidth } = lamp.element;
      lamp.cell = offsetWidth;
      lamp.home = {
        x: this.left + offsetLeft + offsetWidth / 2,
        floor: this.top + offsetTop + this.bay - this.board * 0.45,
      };
      lamp.painted = "";
      const { body } = lamp;
      body.style.width = `${WIDE * this.scale}px`;
      body.style.height = `${(100 + FOOT + HEAD) * this.scale}px`;
      body.style.top = `${this.bay - this.board * 0.45 - (100 + HEAD) * this.scale}px`;
      body.style.transformOrigin = `50% ${(lamp.hangs ? HEAD : 100 + HEAD) * this.scale}px`;
    }
    this.width = this.wall.parentElement.offsetWidth;
    this.height = this.wall.parentElement.offsetHeight;
    this.wake();
  }

  // ---- Suasana ----

  /** Cat dinding baru, menyebar dari titik `at` (piksel halaman). */
  setPaint(hex, at) {
    const colour = linear(hex);
    if (at && this.#paint && !calm.matches) {
      this.#wash = {
        colour,
        x: at[0],
        y: at[1],
        radius: 0,
        end: Math.hypot(this.width, Math.min(this.height, 2400)),
      };
    } else {
      this.#paint = colour;
      this.#wash = null;
    }
    this.wake();
  }

  setDay(day, now = false) {
    this.#day.goal = day ? 1 : 0;
    if (now || calm.matches) this.#day.now = this.#day.goal;
    this.wake();
  }

  /** Padamkan yang tidak lolos `test`, tanpa memindahkan apa pun. null = nyalakan semua lagi. */
  preview(test, kelvin) {
    this.#kelvin = kelvin;
    for (const lamp of this.#lamps.values()) {
      const fits = !test || test(lamp.product);
      lamp.turn(fits ? 1 : 0.03);
      lamp.element.classList.toggle("mati", !fits);
      lamp.striking &&= !test;
      const next = shownKelvin(lamp.product.kelvin, kelvin);
      if (next !== lamp.kelvin) {
        lamp.kelvin = next;
        lamp.painted = "";
      }
    }
    this.wake();
  }

  /** Suasana sekarang, dipakai juga oleh rincian lampu. */
  get mood() {
    return { paint: this.#wash?.colour || this.#paint, day: this.#day.now };
  }

  // ---- Gambar ----

  wake() {
    if (!this.works || this.#frame) return;
    this.#last = performance.now();
    this.#frame = requestAnimationFrame((time) => this.#tick(time));
  }

  #tick(time) {
    this.#frame = 0;
    if (!this.works) return;
    const dt = Math.min(0.034, Math.max(0.001, (time - this.#last) / 1000));
    this.#last = time;
    const all = [...this.#lamps.values(), ...this.#leaving];
    let moving = false;
    for (const lamp of all) moving = lamp.step(dt) || moving;

    const day = this.#day;
    if (day.now !== day.goal) {
      day.now += Math.sign(day.goal - day.now) * dt * 2.4;
      if (Math.abs(day.goal - day.now) < 0.04) day.now = day.goal;
      moving = true;
    }
    if (this.#wash) {
      this.#wash.radius += dt * (900 + this.#wash.radius * 3.2);
      if (this.#wash.radius > this.#wash.end) {
        this.#paint = this.#wash.colour;
        this.#wash = null;
      }
      moving = true;
    }

    const glow = (lamps) => lamps.reduce((sum, lamp) => sum + Math.min(1, lamp.seen), 0);
    const meant = this.lamps.filter((lamp) => lamp.goal > 0.5);
    const lit = glow(this.lamps) / 12;
    const awake = glow(meant) / (meant.length || 1);
    const paint = this.#wash?.colour || this.#paint;
    const room = roomLight(paint, day.now, lit, awake);
    const mood = `${lit.toFixed(2)} ${day.now.toFixed(2)} ${paint}`;
    for (const lamp of all) this.#draw(lamp, room, mood);
    this.#drawWall(all, room);
    this.onLight(awake);
    if (moving) this.#frame = requestAnimationFrame((next) => this.#tick(next));
  }

  #draw(lamp, room, mood) {
    const { body, shift } = lamp;
    const { zoom } = lamp;
    // Label menghilang selama lampunya berjalan, supaya tidak menabrak label lain.
    lamp.label.style.opacity = 1 - Math.min(1, Math.hypot(shift.x, shift.y) / 70);
    lamp.link.style.transform =
      shift.x || shift.y || zoom !== 1
        ? `translate(${shift.x}px, ${shift.y}px) scale(${zoom})`
        : "";
    body.style.transform = lamp.swing ? `translateX(-50%) rotate(${-lamp.swing}rad)` : "";
    const look = `${lamp.seen.toFixed(3)} ${lamp.spin.toFixed(3)} ${lamp.kelvin} ${mood} ${this.scale}`;
    if (look === lamp.painted || lamp.painted === "hilang") return;
    lamp.painted = look;
    const scale = this.scale * this.sharp;
    const [width, height] = [Math.round(WIDE * scale), Math.round((100 + FOOT + HEAD) * scale)];
    if (body.width !== width || body.height !== height) [body.width, body.height] = [width, height];
    this.lampPainter.paint(lamp.shape, {
      width,
      height,
      scale,
      foot: FOOT * scale,
      light: lamp.light(1.5),
      room,
      spin: lamp.spin,
    });
    const pen = body.getContext("2d");
    pen.clearRect(0, 0, width, height);
    pen.drawImage(this.lampPainter.canvas, 0, 0, width, height, 0, 0, width, height);
  }

  #drawWall(all, room) {
    const pitch = this.bay + this.strip;
    const spots = [];
    const feet = [];
    for (const lamp of all) {
      const middle = lamp.home.floor + lamp.shift.y - this.bay * 0.5;
      const row = Math.floor((middle - this.top) / pitch);
      spots.push(...lamp.spots(this.scale, row));
      feet.push(...lamp.feet(this.scale, row));
    }
    this.wallPainter.paint(spots, feet, {
      width: this.width,
      height: this.height,
      sharp: 0.5,
      rows: [this.top, this.bay, pitch, this.board],
      last: this.top + pitch * Math.ceil(this.lamps.length / this.columns),
      scale: this.scale,
      paint: this.#paint,
      wash: this.#wash,
      above: room.wall,
      sun: room.sun,
    });
    const { canvas } = this.wallPainter;
    if (this.wall.width !== canvas.width || this.wall.height !== canvas.height) {
      [this.wall.width, this.wall.height] = [canvas.width, canvas.height];
    }
    this.pen.drawImage(canvas, 0, 0);
  }

  // ---- Sentuhan ----

  #listen() {
    const lampAt = (target) => this.#lamps.get(target?.closest?.(".lampu")?.dataset.id);
    const boost = (event, value) => {
      const lamp = lampAt(event.target);
      if (!lamp || lamp.element.contains(event.relatedTarget)) return;
      lamp.boost = value;
      this.wake();
    };
    this.list.addEventListener(
      "pointerover",
      (event) => event.pointerType === "mouse" && boost(event, 1.22),
    );
    this.list.addEventListener("pointerout", (event) => boost(event, 1));
    this.list.addEventListener("focusin", (event) => boost(event, 1.22));
    this.list.addEventListener("focusout", (event) => boost(event, 1));
    handle(this.list, { lampAt, scale: () => this.scale, wake: () => this.wake() });
  }
}

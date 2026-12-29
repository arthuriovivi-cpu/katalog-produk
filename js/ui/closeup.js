// Rincian satu lampu: dindingnya jadi milik lampu itu sendiri.

import { FEATURES, STUFFS } from "../catalog/options.js";
import { kelvinText, lampsNeeded, lightName, number, price } from "../catalog/words.js";
import { $, calm, make } from "../dom.js";
import { Lamp } from "../light/lamp.js";
import { roomLight } from "../light/room.js";
import { handle } from "./handle.js";

const label = (options, value) => options.find(([name]) => name === value)?.[1];

export class Closeup {
  #lamp = null;
  #frame = 0;
  #last = 0;

  constructor(dialog, { rack, lamps, hrefOf, onClose, onSwitch, onCopy }) {
    Object.assign(this, { dialog, rack, lamps, hrefOf, onClose, onSwitch });
    this.stage = $(".panggung", dialog);
    this.wall = $(".tembok", dialog);
    this.body = $(".badan", dialog);
    this.dimmer = $("#redup", dialog);
    this.warmer = $("#suhu", dialog);
    this.size = [3, 4];

    handle(this.stage, {
      lampAt: () => this.#lamp,
      scale: () => this.scale,
      wake: () => this.wake(),
    });
    new ResizeObserver(() => this.wake()).observe(this.stage);
    this.dimmer.addEventListener("input", () => {
      this.#lamp.goal = this.dimmer.value / 100;
      this.#lamp.striking = false;
      this.#say();
      this.wake();
    });
    this.warmer.addEventListener("input", () => {
      this.#lamp.kelvin = +this.warmer.value;
      this.#say();
      this.wake();
    });
    $("#sakelar", dialog).addEventListener("click", () => {
      const on = this.#lamp.goal > 0;
      this.#lamp.turn(on ? 0 : this.dimmer.value / 100);
      this.#say();
      this.wake();
    });
    for (const button of dialog.querySelectorAll("[data-ukur]")) {
      button.addEventListener("click", () => {
        const at = +button.dataset.ukur;
        this.size[at] = Math.min(9, Math.max(1, this.size[at] + +button.dataset.ubah));
        this.#measureRoom();
      });
    }
    $("#salin", dialog).addEventListener("click", onCopy);
    $(".tutup", dialog).addEventListener("click", () => this.onClose());
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      this.onClose();
    });
    dialog.addEventListener("click", (event) => event.target === dialog && this.onClose());
  }

  get isOpen() {
    return this.dialog.open;
  }

  open(product) {
    const { dialog } = this;
    this.#lamp = new Lamp(product);
    this.#lamp.glow = 0;
    this.#lamp.turn(1, calm.matches ? 0 : 0.25);
    if (calm.matches) this.#lamp.glow = 1;
    $("#dekat-nama", dialog).textContent = product.name;
    $(".harga", dialog).textContent = price(product.price);
    $(".catatan", dialog).textContent = product.note;
    this.body.dataset.kind = product.kind;
    if (!this.rack.works) $(".foto", dialog).src = `gambar/${product.id}.webp`;

    const tunable = Array.isArray(product.kelvin);
    $(".atur-suhu", dialog).hidden = !tunable;
    if (tunable) {
      [this.warmer.min, this.warmer.max] = product.kelvin;
      this.warmer.value = this.#lamp.kelvin;
    }
    $(".atur-redup", dialog).hidden = !product.features.includes("redup");
    this.dimmer.value = 100;

    const facts = [
      ["Terang", `${number(product.lumen)} lumen dari ${product.watt} watt`],
      ["Warna cahaya", kelvinText(product.kelvin)],
      ["Bahan", label(STUFFS, product.stuff)],
      ["Ukuran", product.size],
      [
        "Fitur",
        product.features
          .map((name) => label(FEATURES, name))
          .join(", ")
          .toLowerCase(),
      ],
    ];
    $("dl", dialog).replaceChildren(
      ...facts
        .filter(([, value]) => value)
        .map(([name, value]) => make("div", {}, make("dt", {}, name), make("dd", {}, value))),
    );

    const same = this.lamps.filter(({ model }) => model === product.model);
    const others = $(".varian", dialog);
    others.hidden = same.length < 2;
    others.replaceChildren(
      ...same.map((lamp) =>
        make("a", {
          href: this.hrefOf(lamp),
          "aria-label": lamp.name,
          title: lamp.name,
          "aria-current": lamp === product && "true",
          style: `--titik:${lamp.options.colour || "#f6f3ee"}`,
          onclick: (event) => {
            if (event.ctrlKey || event.metaKey || event.shiftKey) return;
            event.preventDefault();
            if (lamp !== product) this.onSwitch(lamp);
          },
        }),
      ),
    );
    this.#measureRoom();
    this.#say();
    if (!dialog.open) dialog.showModal();
    this.wake();
  }

  close() {
    this.dialog.close();
    this.#lamp = null;
  }

  #say() {
    const lamp = this.#lamp;
    const on = lamp.goal > 0;
    const button = $("#sakelar", this.dialog);
    button.setAttribute("aria-pressed", on);
    button.textContent = on ? "Padamkan" : "Nyalakan";
    $("#nilai-redup", this.dialog).value = `${this.dimmer.value}%`;
    $("#nilai-suhu", this.dialog).value =
      `${lamp.kelvin} K, ${lightName(lamp.kelvin).toLowerCase()}`;
  }

  #measureRoom() {
    const [long, wide] = this.size;
    const count = lampsNeeded(long, wide, this.#lamp.product.lumen);
    $("#panjang", this.dialog).value = long;
    $("#lebar", this.dialog).value = wide;
    $("#butuh", this.dialog).textContent = `butuh ${count} lampu ini`;
  }

  wake() {
    if (this.#frame || !this.#lamp || !this.rack.works) return;
    this.#last = performance.now();
    this.#frame = requestAnimationFrame((time) => this.#tick(time));
  }

  #tick(time) {
    this.#frame = 0;
    const lamp = this.#lamp;
    if (!lamp || !this.rack.works) return;
    const dt = Math.min(0.034, Math.max(0.001, (time - this.#last) / 1000));
    this.#last = time;
    const moving = lamp.step(dt);
    const { clientWidth: width, clientHeight: height } = this.stage;
    if (width && height) this.#draw(lamp, width, height);
    if (moving) this.#frame = requestAnimationFrame((next) => this.#tick(next));
  }

  #draw(lamp, width, height) {
    const board = 16;
    const lip = Math.max(18, height * 0.07); // sisi depan papan
    const bay = height - lip;
    this.scale = Math.min(bay / 100, width / 66);
    const scale = this.scale;
    const floor = bay - board * 0.45;
    lamp.home = {
      x: width / 2,
      floor: lamp.hangs ? scale * 100 : lamp.fixed ? bay / 2 + lamp.shape.middle * scale : floor,
    };
    const { paint, day } = this.rack.mood;
    const lit = Math.min(1, lamp.seen);
    const room = roomLight(paint, day, lit, lit);

    const sharp = Math.min(2, devicePixelRatio || 1);
    const [w, h] = [Math.round(68 * scale * sharp), Math.round(108 * scale * sharp)];
    const { body, wall } = this;
    if (body.width !== w || body.height !== h) [body.width, body.height] = [w, h];
    Object.assign(body.style, {
      width: `${68 * scale}px`,
      height: `${108 * scale}px`,
      top: `${lamp.home.floor - 103 * scale}px`,
      transformOrigin: `50% ${(lamp.hangs ? 3 : 103) * scale}px`,
      transform: `translateX(-50%) rotate(${-lamp.swing}rad)`,
    });
    const { lampPainter, wallPainter } = this.rack;
    lampPainter.paint(lamp.shape, {
      width: w,
      height: h,
      scale: scale * sharp,
      foot: 5 * scale * sharp,
      light: lamp.light(1.5),
      room,
      spin: lamp.spin,
    });
    const pen = body.getContext("2d");
    pen.clearRect(0, 0, w, h);
    pen.drawImage(lampPainter.canvas, 0, 0, w, h, 0, 0, w, h);

    // Di rak dindingnya diterangi bersama. Di sini ia sendirian, jadi cahayanya dibuat lebih kuat.
    const spots = lamp.spots(scale, 0, lamp.shape.cast.span ? 1.25 : 2);
    wallPainter.paint(spots, lamp.feet(scale, 0), {
      width,
      height,
      sharp: 1,
      rows: [0, bay, height * 2, board],
      last: height * 2,
      scale,
      paint,
      wash: null,
      above: room.wall,
      sun: room.sun,
    });
    if (wall.width !== wallPainter.canvas.width || wall.height !== wallPainter.canvas.height) {
      [wall.width, wall.height] = [wallPainter.canvas.width, wallPainter.canvas.height];
    }
    wall.getContext("2d").drawImage(wallPainter.canvas, 0, 0);
    this.stage.style.setProperty("--bibir", `${lip}px`);
  }
}

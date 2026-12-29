// Satu lampu di dinding: menyala dan padam, berayun, berputar, dan berpindah tempat.

import { warmth } from "./colour.js";
import { shapeOf } from "./models.js";

// Nyala pertama berkedip dulu seperti lampu sungguhan: [detik, terang].
const STRIKE = [
  [0, 0],
  [0.05, 0.7],
  [0.1, 0.16],
  [0.17, 0.95],
  [0.23, 0.45],
  [0.34, 1.12],
  [0.55, 1],
];
const GRAVITY = 62;
const AWAY = 1.25; // jarak ke dinding dilebihkan supaya cahayanya menyebar lebih lembut

function strike(age) {
  const next = STRIKE.findIndex(([time]) => time > age);
  if (next < 0) return 1;
  const [[t0, a], [t1, b]] = [STRIKE[next - 1], STRIKE[next]];
  return a + ((b - a) * (age - t0)) / (t1 - t0);
}

/** Suhu yang ditampilkan: lampu yang bisa diatur mengikuti rentang yang sedang dipilih. */
export function shownKelvin(kelvin, [low, high] = [0, 9999]) {
  if (!Array.isArray(kelvin)) return kelvin;
  return Math.min(kelvin[1], high, Math.max(kelvin[0], low, 3000));
}

export class Lamp {
  glow = 0; // terang sekarang
  goal = 0; // terang yang dituju
  boost = 1; // sedikit lebih terang saat disentuh
  age = 0;
  wait = 0;
  striking = false;
  shift = { x: 0, y: 0, vx: 0, vy: 0 }; // jarak dari tempat seharusnya
  zoom = 1; // ukurannya dibanding ukuran seharusnya, selama rak berubah besar
  swing = 0; // sudut ayunan (radian)
  speed = 0;
  spin = 0; // putaran pada sumbu tegak
  spinning = 0;
  held = false;
  home = { x: 0, floor: 0 }; // tengah kolomnya dan tinggi raknya, piksel CSS
  painted = "";
  #shape;

  constructor(product) {
    this.product = product;
    this.hangs = product.kind === "gantung";
    this.fixed = product.kind === "dinding";
    this.power = Math.min(1.35, Math.max(0.62, (product.lumen / 800) ** 0.35));
    this.kelvin = shownKelvin(product.kelvin);
  }

  /** Bentuknya baru dibuat saat mau dilukis. Perangkat tanpa WebGL tidak membuatnya sama sekali. */
  get shape() {
    return (this.#shape ??= shapeOf(this.product.model, this.product.options));
  }

  /** Nyalakan atau padamkan. `wait` = jeda dalam detik. */
  turn(goal, wait = 0) {
    if (goal === this.goal) return;
    this.striking = goal > 0.5 && this.glow < 0.3;
    this.goal = goal;
    this.wait = wait;
    this.age = 0;
  }

  /** Dorong ayunannya. Yang berdiri di rak hanya bergoyang sedikit. */
  push(force) {
    if (this.fixed) return;
    this.speed += force * (this.hangs ? 1 : 0.35);
  }

  get still() {
    const { x, y, vx, vy } = this.shift;
    return (
      this.glow === this.goal * this.boost &&
      this.wait <= 0 &&
      !this.held &&
      this.zoom === 1 &&
      !(x || y || vx || vy || this.swing || this.speed || this.spinning)
    );
  }

  step(dt) {
    if (this.wait > 0) this.wait -= dt;
    else {
      this.age += dt;
      const goal = this.goal * this.boost;
      if (this.striking) {
        this.glow = strike(this.age) * goal;
        if (this.age > 0.55) this.striking = false;
      } else {
        this.glow += (goal - this.glow) * (1 - Math.exp(-dt / (goal < this.glow ? 0.07 : 0.11)));
        if (Math.abs(goal - this.glow) < 0.004) this.glow = goal;
      }
    }

    const { shift } = this;
    const before = shift.vx;
    if (this.wait <= 0 && (shift.x || shift.y || shift.vx || shift.vy)) {
      for (const axis of ["x", "y"]) {
        const v = `v${axis}`;
        shift[v] += (-150 * shift[axis] - 21 * shift[v]) * dt;
        shift[axis] += shift[v] * dt;
      }
      if (Math.hypot(shift.x, shift.y) < 0.2 && Math.hypot(shift.vx, shift.vy) < 4) {
        Object.assign(shift, { x: 0, y: 0, vx: 0, vy: 0 });
      }
    }

    if (this.wait <= 0 && this.zoom !== 1) {
      this.zoom += (1 - this.zoom) * (1 - Math.exp(-dt * 9));
      if (Math.abs(1 - this.zoom) < 0.003) this.zoom = 1;
    }

    if (!this.held) {
      // Bandul: ditarik gaya berat, tertinggal saat relnya bergerak.
      const pull = this.hangs ? GRAVITY : GRAVITY * 5.5;
      const drag = this.hangs ? 1.5 : 9;
      const jerk = (shift.vx - before) * (this.hangs ? 0.0024 : 0.0007);
      this.speed += -pull * Math.sin(this.swing) * dt - drag * this.speed * dt - jerk;
      this.swing = Math.max(-0.85, Math.min(0.85, this.swing + this.speed * dt));
      if (Math.abs(this.swing) < 0.0012 && Math.abs(this.speed) < 0.012)
        this.swing = this.speed = 0;
      this.spin += this.spinning * dt;
      this.spinning *= Math.exp(-dt * 2.6);
      if (Math.abs(this.spinning) < 0.02) this.spinning = 0;
    }
    return !this.still;
  }

  /** Terang yang terlihat: meredup selama berpindah, terang lagi setelah sampai. */
  get seen() {
    const { x, y } = this.shift;
    return this.glow * (1 - 0.6 * Math.min(1, Math.hypot(x, y) / 90));
  }

  /** Warna cahayanya. Makin redup makin hangat. */
  light(strength = 1) {
    const kelvin = this.kelvin * (0.74 + 0.26 * Math.min(1, this.seen));
    return warmth(kelvin).map((value) => value * this.seen * this.power * strength);
  }

  /** Titik putar ayunannya, dalam satuan: rel untuk yang bergantung, rak untuk yang berdiri. */
  get pivot() {
    return this.hangs ? 100 : 0;
  }

  /** Sumber cahayanya di dinding, untuk pelukis dinding. */
  spots(scale, row, strength = 1) {
    if (this.seen < 0.004) return [];
    const { cast, bulb, spots = [bulb.at], z } = this.shape;
    const white = this.seen * this.power;
    const light = this.light().map((value) => (value + white) * 1.65 * strength);
    const [c, s] = [Math.cos(this.swing), Math.sin(this.swing)];
    const [x, floor] = [this.home.x + this.shift.x, this.home.floor + this.shift.y];
    const turn = Math.cos(this.spin);
    const size = scale * this.zoom;
    return spots.map(([bx, by]) => {
      const [px, py] = [bx * turn, by - this.pivot];
      return {
        x: x + (px * c - py * s) * size,
        y: floor - (px * s + py * c + this.pivot) * size,
        z: z * AWAY,
        row,
        light: light.map((value) => value / spots.length ** 0.7),
        side: cast.side,
        up: cast.up,
        down: cast.down,
        net: cast.net || 0,
        lean: (cast.lean || 0) * turn + this.swing,
        span: cast.span || [0, 0],
        ring: cast.ring || 0,
      };
    });
  }

  /** Kaki yang menapak di papan rak, untuk bayangannya. Menciut selama lampunya pindah baris. */
  feet(scale, row) {
    const { feet = [], z } = this.shape;
    const lifted = Math.min(1, Math.abs(this.shift.y) / 40);
    const [c, s] = [Math.cos(this.spin), Math.sin(this.spin)];
    return feet.map(([x, r, depth = 0]) => ({
      x: this.home.x + this.shift.x + (x * c + depth * s) * scale * this.zoom,
      z: z * AWAY + depth * c - x * s,
      row,
      radius: r * this.zoom - lifted * (r + 8),
    }));
  }
}

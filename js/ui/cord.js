// Tali lampu kamar di pojok kanan atas. Ditarik ke bawah, siang berganti malam.

import { calm } from "../dom.js";

const LINKS = 9;
const REST = 92;
const PULL = 24; // sejauh ini sudah terhitung ditarik

export class Cord {
  #points = Array.from({ length: LINKS + 1 }, (_, i) => {
    const y = (i / LINKS) * REST;
    return { x: 0, y, px: 0, py: y };
  });
  #held = null;
  #frame = 0;
  #last = 0;

  constructor(button, { onPull }) {
    this.button = button;
    this.onPull = onPull;
    this.line = button.querySelector("path");
    this.knob = button.querySelector("g");
    // Tanpa ini, teks yang sedang terpilih ikut terseret dan talinya tidak terpegang.
    button.addEventListener("mousedown", (event) => event.preventDefault());
    button.addEventListener("pointerdown", (event) => {
      this.pulled = false;
      if (event.button) return;
      button.setPointerCapture(event.pointerId);
      const end = this.#points.at(-1);
      this.#held = {
        x: event.clientX - end.x,
        y: event.clientY - end.y,
        to: { x: end.x, y: end.y },
        far: 0,
      };
      this.#wake();
    });
    button.addEventListener("pointermove", (event) => {
      if (!this.#held || this.#held.alone) return;
      const x = event.clientX - this.#held.x;
      const y = event.clientY - this.#held.y;
      // Talinya cuma melar sedikit.
      const far = Math.hypot(x, y);
      const most = REST + 46;
      const k = far > most ? most / far : 1;
      this.#held.to = { x: x * k, y: y * k };
      this.#held.far = Math.max(this.#held.far, y * k - REST);
    });
    const drop = () => {
      if (!this.#held || this.#held.alone) return;
      const pulled = this.#held.far > PULL;
      this.#held = null;
      if (pulled) {
        this.pulled = true;
        this.onPull();
      }
    };
    button.addEventListener("pointerup", drop);
    button.addEventListener("pointercancel", () => (this.#held = null));
    button.addEventListener("click", (event) => {
      const done = this.pulled || event.detail > 1; // ketukan kedua dari klik ganda diabaikan
      this.pulled = false;
      if (done) return;
      // Sekadar diketuk atau lewat papan ketik: talinya menarik dirinya sendiri.
      if (!calm.matches) this.tug(event.detail ? 34 : 30);
      this.onPull();
    });
    this.#draw();
  }

  /** Tarik sendiri, tanpa tangan. */
  tug(depth) {
    if (this.#held) return;
    const end = this.#points.at(-1);
    const pull = { to: { x: end.x + 3, y: REST + depth }, alone: true };
    this.#held = pull;
    setTimeout(() => {
      if (this.#held === pull) this.#held = null;
    }, 110);
    this.#wake();
  }

  #wake() {
    if (this.#frame) return;
    this.#last = performance.now();
    this.#frame = requestAnimationFrame((time) => this.#tick(time));
  }

  #tick(time) {
    const steps = Math.min(4, Math.max(1, Math.round((time - this.#last) / 8)));
    this.#last = time;
    let motion = 0;
    for (let s = 0; s < steps; s++) {
      for (const point of this.#points.slice(1)) {
        const [vx, vy] = [(point.x - point.px) * 0.982, (point.y - point.py) * 0.982];
        [point.px, point.py] = [point.x, point.y];
        point.x += vx;
        point.y += vy + 0.09;
      }
      for (let k = 0; k < 14; k++) {
        const end = this.#points.at(-1);
        if (this.#held) Object.assign(end, this.#held.to);
        this.#points.forEach((b, i) => {
          if (!i) return;
          const a = this.#points[i - 1];
          const [dx, dy] = [b.x - a.x, b.y - a.y];
          const far = Math.hypot(dx, dy) || 1;
          const off = ((far - REST / LINKS) / far) * (this.#held ? 0.32 : 0.5);
          if (i > 1) {
            a.x += dx * off;
            a.y += dy * off;
          }
          b.x -= dx * off * (i > 1 ? 1 : 2);
          b.y -= dy * off * (i > 1 ? 1 : 2);
        });
        Object.assign(this.#points[0], { x: 0, y: 0 });
      }
      // Tali yang baru dilepas tidak boleh melenting terlalu jauh.
      for (const point of this.#points) {
        const [vx, vy] = [point.x - point.px, point.y - point.py];
        const over = Math.hypot(vx, vy) / 2.6;
        if (over > 1) [point.px, point.py] = [point.x - vx / over, point.y - vy / over];
      }
    }
    for (const point of this.#points)
      motion = Math.max(motion, Math.hypot(point.x - point.px, point.y - point.py));
    this.#draw();
    this.#frame = 0;
    if (this.#held || motion > 0.02)
      this.#frame = requestAnimationFrame((next) => this.#tick(next));
  }

  #draw() {
    const at = this.#points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`);
    this.line.setAttribute("d", `M${at.join("L")}`);
    const end = this.#points.at(-1);
    const before = this.#points.at(-2);
    const angle = (Math.atan2(end.x - before.x, end.y - before.y) * -180) / Math.PI;
    this.knob.setAttribute(
      "transform",
      `translate(${end.x.toFixed(1)} ${end.y.toFixed(1)}) rotate(${angle.toFixed(1)})`,
    );
  }
}

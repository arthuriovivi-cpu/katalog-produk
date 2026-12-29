// Memegang lampu: yang bergantung bisa diayun, yang berdiri bisa diputar.

import { calm } from "../dom.js";

const limit = (value, most) => Math.max(-most, Math.min(most, value));

/** `lampAt(target)` mencari lampu di bawah kursor, `scale()` piksel per satuan, `wake()` meminta gambar baru. */
export function handle(area, { lampAt, scale, wake }) {
  let held = null;
  let dragged = false;

  function release() {
    if (!held) return;
    held.lamp.held = false;
    held = null;
    wake();
  }

  function nudge(event) {
    // Kursor yang lewat ikut menyenggol lampunya.
    const lamp =
      event.pointerType === "mouse" && area.contains(event.target) && lampAt(event.target);
    if (!lamp?.hangs || calm.matches) return;
    lamp.push(limit(event.movementX * 0.012, 0.3));
    wake();
  }

  function drag(event) {
    const { lamp } = held;
    if (!dragged) {
      if (Math.abs(event.clientX - held.start) < 7) return;
      dragged = true;
      lamp.held = true;
      area.setPointerCapture?.(event.pointerId);
    }
    const step = event.clientX - held.x;
    const dt = Math.max(4, event.timeStamp - held.time) / 1000;
    [held.x, held.time] = [event.clientX, event.timeStamp];
    if (lamp.hangs) {
      const reach = Math.max(50, (100 - lamp.shape.middle) * scale());
      lamp.swing = limit(held.from + Math.atan((event.clientX - held.start) / reach), 0.8);
      lamp.speed = limit(step / dt / reach, 7);
    } else {
      lamp.spin += step * 0.014;
      lamp.spinning = limit((step * 0.014) / dt, 14);
    }
    wake();
  }

  area.addEventListener("pointerdown", (event) => {
    if (held) return; // jari kedua tidak merebutnya
    dragged = false;
    const lamp = lampAt(event.target);
    if (!lamp || lamp.fixed || event.button) return;
    const { clientX: x, timeStamp: time, pointerId: id } = event;
    held = { lamp, start: x, x, time, id, from: lamp.swing };
  });

  // Didengar di seluruh jendela, karena jarinya bisa terangkat di luar raknya.
  addEventListener("pointermove", (event) => {
    if (!held) nudge(event);
    else if (event.pointerId !== held.id) return;
    else if (event.pointerType === "mouse" && !(event.buttons & 1)) release();
    else drag(event);
  });
  for (const name of ["pointerup", "pointercancel"]) {
    addEventListener(name, (event) => event.pointerId === held?.id && release());
  }
  area.addEventListener("dragstart", (event) => event.preventDefault());
  // Habis digeser, jangan ikut membuka rinciannya.
  area.addEventListener(
    "click",
    (event) => {
      if (dragged) event.preventDefault();
      dragged = false;
    },
    true,
  );
}

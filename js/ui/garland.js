// Nomor halaman sebagai untaian bohlam. Yang menyala = halaman yang sedang dibuka.

import { calm, icon, make } from "../dom.js";

export class Garland {
  #count = 0;
  #page = 1;

  /** `onPage(nomor)` dipanggil saat sebuah bohlam ditekan, `hrefOf(nomor)` memberi alamatnya. */
  constructor(nav, { onPage, hrefOf }) {
    Object.assign(this, { nav, onPage, hrefOf });
    this.wire = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.append(this.wire);
    this.list = make("ol");
    nav.append(svg, this.list);
    nav.addEventListener("click", (event) => {
      const link = event.target.closest("a");
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (!link.hasAttribute("aria-disabled")) this.onPage(+link.dataset.page);
    });
    new ResizeObserver(() => this.#hang()).observe(nav);
  }

  /** Alamat tiap bohlam ikut berubah kalau cat atau suasananya berubah. */
  relink() {
    if (this.#count) this.render(this.#count, this.#page);
  }

  render(pages, page) {
    this.#page = page;
    this.nav.hidden = pages < 2;
    if (this.#count !== pages) {
      this.#count = pages;
      const step = (name, label) =>
        make("li", { class: "geser" }, make("a", { "aria-label": label }, icon(name, 18)));
      this.list.replaceChildren(
        step("kiri", "Halaman sebelumnya"),
        ...Array.from({ length: pages }, (_, i) =>
          make(
            "li",
            {},
            make("a", { class: "bohlam", "aria-label": `Halaman ${i + 1}` }, `${i + 1}`),
          ),
        ),
        step("kanan", "Halaman berikutnya"),
      );
      this.#hang();
    }
    [...this.list.children].forEach((item, i) => {
      const link = item.firstElementChild;
      const target = i === 0 ? page - 1 : i > pages ? page + 1 : i;
      const usable = target >= 1 && target <= pages;
      link.dataset.page = target;
      if (usable) {
        link.href = this.hrefOf(target);
        link.removeAttribute("role");
        link.removeAttribute("aria-disabled");
      } else {
        link.removeAttribute("href");
        link.setAttribute("role", "link");
        link.setAttribute("aria-disabled", "true");
      }
      if (i > 0 && i <= pages && i === page) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  /** Goyangkan untaiannya ke satu arah. */
  sway(direction) {
    if (calm.matches) return;
    [...this.list.children].forEach((item, i) => {
      const turns = [0, 15, -10, 6, -3, 1, 0].map((angle) => `${angle * direction}deg`);
      item.animate({ rotate: turns }, { duration: 1500, delay: i * 25, easing: "ease-in-out" });
    });
  }

  #hang() {
    const width = this.nav.clientWidth;
    if (!width) return;
    const items = [...this.list.children];
    const sag = Math.min(26, width * 0.06);
    const height = (t) => 5 + sag * 4 * t * (1 - t);
    items.forEach((item, i) => {
      const t = (i + 0.5) / items.length;
      item.style.left = `${t * width}px`;
      item.style.top = `${height(t)}px`;
    });
    // Kawatnya diteruskan ke kiri dan kanan sampai lewat dari tepi layar.
    const points = Array.from({ length: 49 }, (_, i) => {
      const t = i / 24 - 0.5;
      return `${(t * width).toFixed(1)} ${height(t).toFixed(1)}`;
    });
    this.wire.setAttribute("d", `M${points.join("L")}`);
  }
}

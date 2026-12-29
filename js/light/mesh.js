// Membuat bentuk 3D dari kode. Setiap titik punya posisi, arah permukaan (normal), dan koordinat pola (uv).

export const TAU = Math.PI * 2;

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a) => {
  const size = Math.hypot(...a) || 1;
  return [a[0] / size, a[1] / size, a[2] / size];
};

/** Permukaan dari sebuah fungsi: `at(u, v)` dengan u dan v dari 0 sampai 1. */
export function sheet(at, across, along) {
  const step = 1e-3;
  const vertices = new Float32Array((across + 1) * (along + 1) * 8);
  const indices = [];
  let o = 0;
  for (let j = 0; j <= along; j++) {
    for (let i = 0; i <= across; i++) {
      const [u, v] = [i / across, j / along];
      const point = at(u, v);
      const du = minus(at(u + step, v), at(u - step, v));
      const dv = minus(at(u, Math.min(1, v + step)), at(u, Math.max(0, v - step)));
      vertices.set([...point, ...unit(cross(dv, du)), u, v], o);
      o += 8;
      if (i < across && j < along) {
        const a = j * (across + 1) + i;
        const b = a + across + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  }
  return { vertices, indices };
}

/** Gabungkan beberapa bentuk yang bahannya sama. */
export function join(...meshes) {
  const vertices = new Float32Array(meshes.reduce((sum, mesh) => sum + mesh.vertices.length, 0));
  const indices = [];
  let o = 0;
  for (const mesh of meshes) {
    vertices.set(mesh.vertices, o);
    for (const index of mesh.indices) indices.push(index + o / 8);
    o += mesh.vertices.length;
  }
  return { vertices, indices };
}

/** Geser, perbesar, atau putar sebuah bentuk. Putaran dalam radian, urutannya x, y, lalu z. */
export function place(mesh, { at = [0, 0, 0], scale = 1, turn = [0, 0, 0] }) {
  const size = Array.isArray(scale) ? scale : [scale, scale, scale];
  const rotate = ([x, y, z]) => {
    const [a, b, c] = turn;
    [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
    [x, z] = [x * Math.cos(b) + z * Math.sin(b), z * Math.cos(b) - x * Math.sin(b)];
    [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
    return [x, y, z];
  };
  const vertices = mesh.vertices.slice();
  for (let i = 0; i < vertices.length; i += 8) {
    const p = rotate([0, 1, 2].map((k) => vertices[i + k] * size[k]));
    const n = unit(rotate([0, 1, 2].map((k) => vertices[i + 3 + k] / size[k])));
    vertices.set([p[0] + at[0], p[1] + at[1], p[2] + at[2], ...n], i);
  }
  return { vertices, indices: mesh.indices };
}

/** Busur untuk garis tepi, sudutnya dalam derajat. */
export function arc(x, y, rx, ry, from, to, count = 24) {
  return Array.from({ length: count + 1 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / count) * Math.PI) / 180;
    return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry];
  });
}

/** Jaring dari baris-baris cincin yang titiknya sudah dihitung. */
function rings(across, along, fill) {
  const vertices = new Float32Array((across + 1) * (along + 1) * 8);
  const indices = [];
  for (let j = 0, o = 0; j <= along; j++) {
    for (let i = 0; i <= across; i++, o += 8) {
      fill(vertices, o, i, j);
      if (i === across || j === along) continue;
      const a = j * (across + 1) + i;
      const b = a + across + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return { vertices, indices };
}

/**
 * Putar garis tepi `[jari-jari, tinggi]` mengelilingi sumbu tegak, seperti membuat gerabah.
 * Garisnya ditulis dari bawah ke atas. Tekukan yang tajam tetap tajam.
 * `wave(sudut, v)` mengalikan jari-jarinya, untuk lipit dan gelombang.
 */
export function lathe(profile, { sides = 72, sharp = 35, wave } = {}) {
  const runs = [[profile[0]]];
  for (let i = 1; i < profile.length; i++) {
    runs.at(-1).push(profile[i]);
    const next = profile[i + 1];
    if (!next) break;
    const [ax, ay] = [profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]];
    const [bx, by] = [next[0] - profile[i][0], next[1] - profile[i][1]];
    const bend = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by)) * (180 / Math.PI);
    if (bend > sharp) runs.push([profile[i]]);
  }
  const length = profile.length - 1;
  let start = 0;
  return join(
    ...runs.map((run) => {
      const first = start;
      start += run.length - 1;
      return wave ? wavy(run, first, length, sides, wave) : round(run, first, length, sides);
    }),
  );
}

function round(run, first, length, sides) {
  const count = run.length - 1;
  const turns = Array.from({ length: sides + 1 }, (_, i) => {
    const angle = (i / sides) * TAU;
    return [Math.cos(angle), Math.sin(angle)];
  });
  const slopes = run.map((_, j) => {
    const [a, b] = [run[Math.max(0, j - 1)], run[Math.min(count, j + 1)]];
    const [out, up] = [b[1] - a[1], a[0] - b[0]];
    const size = Math.hypot(out, up) || 1;
    return [out / size, up / size];
  });
  return rings(sides, count, (vertices, o, i, j) => {
    const [c, s] = turns[i];
    const [r, y] = run[j];
    const [out, up] = slopes[j];
    vertices[o] = c * r;
    vertices[o + 1] = y;
    vertices[o + 2] = s * r;
    vertices[o + 3] = c * out;
    vertices[o + 4] = up;
    vertices[o + 5] = s * out;
    vertices[o + 6] = i / sides;
    vertices[o + 7] = (first + j) / length;
  });
}

function wavy(run, first, length, sides, wave) {
  const count = run.length - 1;
  const mesh = sheet(
    (u, v) => {
      const t = Math.min(count, Math.max(0, v * count));
      const i = Math.min(count - 1, Math.floor(t));
      const [a, b] = [run[i], run[i + 1]];
      const r = (a[0] + (b[0] - a[0]) * (t - i)) * wave(u * TAU, (first + t) / length);
      return [Math.cos(u * TAU) * r, a[1] + (b[1] - a[1]) * (t - i), Math.sin(u * TAU) * r];
    },
    sides,
    Math.max(count, 40),
  );
  for (let i = 7; i < mesh.vertices.length; i += 8) {
    mesh.vertices[i] = (first + mesh.vertices[i] * count) / length;
  }
  return mesh;
}

export const ball = (radius, y = 0, squash = 1) =>
  lathe(arc(0, y, radius, radius * squash, -90, 90, 36));

/** Pipa sepanjang jalur `path(t)`, t dari 0 sampai 1. */
export function tube(path, radius, { steps = 48, sides = 16, closed = false } = {}) {
  const thick = typeof radius === "function" ? radius : () => radius;
  // Bingkai yang tidak terpuntir: arah samping diteruskan dari titik ke titik.
  const frames = [];
  let side = null;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ahead = unit(minus(path(Math.min(1, t + 1e-3)), path(Math.max(0, t - 1e-3))));
    if (!side) side = unit(cross(ahead, Math.abs(ahead[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
    const up = unit(cross(side, ahead));
    side = unit(cross(ahead, up));
    frames.push([side, up]);
  }
  const centres = Array.from({ length: steps + 1 }, (_, j) => path(j / steps));
  const body = rings(sides, steps, (vertices, o, i, j) => {
    const [c, s] = [Math.cos((i / sides) * TAU), -Math.sin((i / sides) * TAU)];
    const [a, b] = frames[j];
    const r = thick(j / steps);
    for (let k = 0; k < 3; k++) {
      const away = a[k] * c + b[k] * s;
      vertices[o + k] = centres[j][k] + away * r;
      vertices[o + 3 + k] = away;
    }
    vertices[o + 6] = i / sides;
    vertices[o + 7] = j / steps;
  });
  if (closed) return body;
  const ends = [0, 1].map((t) => place(ball(thick(t)), { at: path(t) }));
  return join(body, ...ends);
}

/** Jalur mulus melewati beberapa titik (Catmull-Rom). */
export function through(points) {
  const last = points.length - 1;
  return (t) => {
    const i = Math.min(last - 1, Math.max(0, Math.floor(t * last)));
    const f = t * last - i;
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[Math.min(last, Math.max(0, i + k))]);
    return [0, 1, 2].map(
      (k) =>
        0.5 *
        (2 * b[k] +
          (c[k] - a[k]) * f +
          (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f +
          (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f),
    );
  };
}

export const line = (from, to) => (t) => [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * t);

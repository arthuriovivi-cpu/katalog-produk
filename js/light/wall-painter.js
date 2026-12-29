// Melukis dinding dan rak di belakang lampu. Tiap lampu benar-benar menyinari dinding:
// tudungnya memotong cahaya, anyamannya meninggalkan bayangan, dan raknya ikut terang.

import { compile } from "./lamp-painter.js";

export const MOST = 32; // sumber cahaya yang menyala bersamaan, termasuk yang sedang pergi

const VERTEX = `#version 300 es
in vec2 corner;
out vec2 uv;
void main() { uv = corner * 0.5 + 0.5; gl_Position = vec4(corner, 0.0, 1.0); }`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 ink;

uniform vec2 size; // ukuran kanvas dalam piksel CSS
uniform vec4 rows; // atas baris pertama, tinggi ruang lampu, jarak antarbaris, tebal papan rak
uniform float scale; // piksel per satuan
uniform int count;
uniform vec4 spot[${MOST}]; // x, y, jarak ke dinding, baris
uniform vec4 shine[${MOST}]; // warna cahaya, bagian yang menembus tudung
uniform vec3 form[${MOST}]; // bukaan atas, bukaan bawah, pola anyaman
uniform vec4 lean[${MOST}]; // miring, setengah panjang mendatar dan tegak, jari-jari cincin
uniform int standing;
uniform vec4 feet[${MOST}]; // x, baris, jarak ke dinding, jari-jari
uniform vec3 paint;
uniform vec3 fresh; // cat baru yang sedang menyebar
uniform vec3 wash; // pusat dan jari-jari sebarannya
uniform float last; // tepi bawah baris terakhir
uniform vec3 above;
uniform vec3 sun;

float hash(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
float noise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

// Seberapa bebas cahaya keluar ke arah d lewat lubang atas dan bawah tudungnya.
float gate(vec3 d, vec3 form, float side) {
  float wide = length(d.xz);
  float up = form.x > 0.0 ? smoothstep(-0.16, 0.16, d.y * form.x / wide - 1.0) : 0.0;
  float down = form.y > 0.0 ? smoothstep(-0.16, 0.16, -d.y * form.y / wide - 1.0) : 0.0;
  return mix(side, 1.0, max(up, down));
}

// Titik terdekat pada sumbernya: titik, batang, atau cincin.
vec2 nearest(vec2 d, vec4 lean) {
  float c = cos(lean.x), s = sin(lean.x);
  d = vec2(d.x * c + d.y * s, d.y * c - d.x * s);
  if (lean.w > 0.0) return d - normalize(d + 1e-4) * lean.w;
  if (lean.y + lean.z > 0.0) return d - lean.yz * clamp(dot(d, lean.yz) / dot(lean.yz, lean.yz), -1.0, 1.0);
  return d;
}

void main() {
  vec2 q = vec2(uv.x * size.x, (1.0 - uv.y) * size.y);
  float row = floor((q.y - rows.x) / rows.z);
  float y = q.y - rows.x - row * rows.z; // dari atas ruang lampu
  bool outside = q.y < rows.x || q.y > last;
  float lift = (rows.y - y) / scale; // tinggi dari rak
  float board = (y - (rows.y - rows.w)) / rows.w; // 0..1 di permukaan papan
  bool shelf = !outside && board > 0.0;
  float depth = board * 34.0; // papannya dilihat sedikit dari atas: makin ke bawah makin dekat ke mata

  float grain = noise(q * 0.9) * 0.5 + noise(q * 0.31) * 0.5;
  float edge = distance(q, wash.xy) + (noise(q * 0.02) - 0.5) * 90.0;
  vec3 skin = mix(fresh, paint, smoothstep(wash.z - 26.0, wash.z, edge)) * (0.965 + 0.07 * grain);
  vec3 sum = vec3(0.0);
  float contact = 1.0; // gelap di bawah kaki yang menempel di papan

  for (int i = 0; i < standing && shelf; i++) {
    if (abs(feet[i].y - row) > 0.5) continue;
    float gap = length(vec2((q.x - feet[i].x) / scale, depth - feet[i].z)) - feet[i].w;
    contact *= mix(1.0, smoothstep(-1.0, 7.0, gap), 0.75);
  }
  for (int i = 0; i < count && !outside; i++) {
    if (abs(spot[i].w - row) > 0.5) continue;
    vec3 d;
    float e;
    if (shelf) {
      d = vec3((q.x - spot[i].x) / scale, -(rows.x + (row * rows.z) + rows.y - rows.w - spot[i].y) / scale, depth - spot[i].z);
      e = max(-d.y, 0.0) / pow(dot(d, d), 1.5);
    } else {
      d = vec3(nearest(vec2(q.x - spot[i].x, spot[i].y - q.y) / scale, lean[i]), -spot[i].z);
      e = spot[i].z / pow(dot(d, d), 1.5);
    }
    float open = gate(d, form[i], shine[i].a);
    if (form[i].z > 0.0) {
      // Celah anyaman: garis terang yang makin lebar menjauhi lampunya.
      float turn = atan(d.x, abs(d.z)) * form[i].z;
      float tilt = atan(d.y, length(d.xz)) * form[i].z;
      float net = smoothstep(0.1, 0.9, abs(sin(turn))) * smoothstep(0.1, 0.9, abs(sin(tilt)));
      open = max(open, mix(0.16, 1.0, net) * 0.75);
    }
    sum += shine[i].rgb * e * open * 330.0;
  }

  // Sudut dinding dan rak sedikit lebih gelap karena cahayanya terjepit.
  float corner = outside ? 1.0 : mix(0.7, 1.0, smoothstep(0.0, 16.0, lift)) * mix(0.62, 1.0, smoothstep(0.0, 13.0, y / scale));
  // Siang: cahaya dari sepasang jendela jatuh miring di dinding.
  vec2 w = q - vec2(size.x * 0.4, rows.x + rows.y * 0.85);
  vec2 pane = vec2(w.x * 0.94 + w.y * 0.34, w.y * 0.94 - w.x * 0.2) / clamp(size.x * 0.4, 300.0, 620.0);
  vec2 cell = vec2(abs(abs(pane.x) - 0.42), abs(pane.y));
  float window = (1.0 - smoothstep(0.3, 0.36, cell.x)) * (1.0 - smoothstep(0.42, 0.5, cell.y)) * smoothstep(0.01, 0.026, cell.x) * smoothstep(0.01, 0.024, abs(pane.y + 0.1));
  vec3 day = sun * (0.4 + 0.42 * window);
  // Di tempat remang cahayanya sudah berkali-kali memantul di cat, jadi warnanya makin pekat.
  // Kepala halamannya dibuat lebih terang supaya tidak ikut gelap.
  vec3 deep = pow(skin, vec3(outside ? 1.95 : 1.55));
  vec3 dusk = outside ? mix(above, vec3(dot(above, vec3(0.34, 0.4, 0.26))), 0.6) * 2.9 : above * corner * 1.35;
  // Tulisannya putih di malam hari, jadi terangnya dibatasi di cat yang muda seperti kuning.
  if (outside) dusk *= min(1.0, 0.1 / dot(deep * dusk, vec3(0.2126, 0.7152, 0.0722)) + dot(sun, vec3(1.0)));
  vec3 lit = shelf ? mix(skin, vec3(1.0), 0.16) * (sum * contact + (above * 1.15 + day) * mix(contact, 1.0, 0.3)) : skin * (sum + day * corner) + deep * dusk;
  // Papan rak memantulkan cahaya kembali ke dinding di atasnya
  ink = vec4(pow(1.0 - exp(-lit * 1.6), vec3(1.0 / 2.2)) + (hash(q + 0.5) - 0.5) / 160.0, 1.0);
}`;

export function makeWallPainter() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl) return null;
  const { program, at } = compile(gl, VERTEX, FRAGMENT);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const [spot, shine, lean, foot] = [0, 1, 2, 3].map(() => new Float32Array(MOST * 4));
  const form = new Float32Array(MOST * 3);

  return {
    canvas,
    get lost() {
      return gl.isContextLost();
    },
    /**
     * `lamps` = [{ x, y, z, row, light, side, up, down, net, lean, span, ring }] dan
     * `feet` = [{ x, z, row, radius }]; x dan y dalam piksel CSS.
     */
    paint(lamps, feet, { width, height, sharp, rows, last, scale, paint, wash, above, sun }) {
      const [w, h] = [
        Math.max(1, Math.round(width * sharp)),
        Math.max(1, Math.round(height * sharp)),
      ];
      if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
      gl.viewport(0, 0, w, h);
      const lit = lamps.slice(0, MOST);
      lit.forEach((lamp, i) => {
        spot.set([lamp.x, lamp.y, lamp.z, lamp.row], i * 4);
        shine.set([...lamp.light, lamp.side], i * 4);
        form.set([lamp.up, lamp.down, lamp.net], i * 3);
        lean.set([lamp.lean, ...lamp.span, lamp.ring], i * 4);
      });
      const stood = feet.slice(0, MOST);
      stood.forEach(({ x, row, z, radius }, i) => foot.set([x, row, z, radius], i * 4));
      gl.uniform2f(at.size, width, height);
      gl.uniform4fv(at.rows, rows);
      gl.uniform1f(at.scale, scale);
      gl.uniform1i(at.count, lit.length);
      gl.uniform4fv(at.spot, spot);
      gl.uniform4fv(at.shine, shine);
      gl.uniform3fv(at.form, form);
      gl.uniform4fv(at.lean, lean);
      gl.uniform1i(at.standing, stood.length);
      gl.uniform4fv(at.feet, foot);
      gl.uniform3fv(at.paint, paint);
      gl.uniform3fv(at.fresh, wash ? wash.colour : paint);
      gl.uniform3f(at.wash, wash?.x || 0, wash?.y || 0, wash?.radius || 0);
      gl.uniform1f(at.last, last);
      gl.uniform3fv(at.above, above);
      gl.uniform3fv(at.sun, sun);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}

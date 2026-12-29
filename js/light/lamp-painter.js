// Melukis lampu: bentuk 3D dengan bahan yang ditembus, dipantulkan, atau disorot cahaya bohlamnya sendiri.

const VERTEX = `#version 300 es
in vec3 position;
in vec3 normal;
in vec2 weave;
uniform mat3 turn;
uniform float middle; // tinggi titik putarnya
uniform vec4 frame; // skala x, skala y, geser x, geser y
out vec3 p;
out vec3 n;
out vec2 at;

void main() {
  p = turn * (position - vec3(0.0, middle, 0.0)) + vec3(0.0, middle, 0.0);
  n = turn * normal;
  at = weave;
  float w = 1.0 - p.z / 420.0;
  gl_Position = vec4(p.xy * frame.xy + frame.zw * w, -p.z * 0.004 * w, w);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 p;
in vec3 n;
in vec2 at;
out vec4 ink;

uniform vec3 colour; // warna bahannya
uniform vec3 lining; // warna sisi dalamnya
uniform vec4 stuff; // logam, kasar, tembus cahaya, bening
uniform vec4 pattern; // jenis pola, jumlah mendatar, jumlah tegak, kuat
uniform vec3 bulb; // letak bohlam
uniform vec3 light; // warna kali terang bohlam
uniform float reach; // jarak bohlam ke tudungnya
uniform float shown; // seberapa banyak bagian ini kena cahaya bohlamnya
uniform vec3 above; // cahaya ruangan dari atas
uniform vec3 below; // cahaya ruangan dari bawah
uniform vec3 sun; // cahaya dari jendela
uniform vec3 front; // cahaya lembut dari arah kita, supaya warna aslinya terbaca

const vec3 WINDOW = normalize(vec3(-0.55, 0.62, 0.56));

float hash(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

// Ruangan yang terpantul di permukaan mengilap: jendela di kiri atas dan lampu lain di sekelilingnya.
vec3 room(vec3 d, float rough) {
  vec3 base = mix(below, above, smoothstep(-0.6 - rough, 0.6 + rough, d.y));
  float blur = 0.06 + rough * 0.5;
  vec2 pane = abs(vec2(d.x + 0.52, d.y - 0.5)) - vec2(0.17, 0.26);
  float window = (1.0 - smoothstep(-blur, blur, pane.x)) * (1.0 - smoothstep(-blur, blur, pane.y)) * step(0.0, d.z + 0.3);
  float others = exp(-d.y * d.y * (10.0 - 7.0 * rough)) * smoothstep(0.25, 0.95, abs(d.x));
  return base + window * (sun * 3.0 + above * 2.2) / (1.0 + rough * 5.0) + others * (above + below) * 0.9;
}

float gloss(vec3 normal, vec3 view, vec3 to, float rough) {
  vec3 h = normalize(view + to);
  float a = rough * rough + 0.002;
  float d = dot(normal, h);
  float k = d * d * (a * a - 1.0) + 1.0;
  return a * a / (3.1416 * k * k) * 0.25 / max(dot(to, h), 0.2);
}

void main() {
  vec3 view = normalize(vec3(0.0, 50.0, 420.0) - p);
  vec3 normal = normalize(n);
  bool inside = dot(normal, view) < 0.0;
  if (inside) normal = -normal;
  vec3 skin = inside ? lining : colour;
  float metal = inside ? 0.0 : stuff.x, rough = stuff.y, through = stuff.z, clear = stuff.w;
  float shade = 1.0; // terang-gelap dari polanya
  int kind = int(pattern.x + 0.5);

  if (kind == 1) { // lipit tegak
    float fold = sin(at.x * 6.2832 * pattern.y);
    shade = 1.0 + fold * 0.24 * pattern.w;
    normal = normalize(normal + normalize(cross(normal, vec3(0, 1, 0)) + 1e-4) * cos(at.x * 6.2832 * pattern.y) * 0.34 * pattern.w);
  } else if (kind == 2) { // rusuk mendatar lampion
    float rib = abs(fract(at.y * pattern.z) - 0.5) * 2.0;
    float edge = fwidth(at.y * pattern.z) * 2.0;
    shade = mix(0.62, 1.0, smoothstep(0.04, 0.16 + edge, 1.0 - rib)) * (1.0 + 0.12 * (0.5 - rib));
    normal = normalize(normal + vec3(0, (fract(at.y * pattern.z) - 0.5) * 0.5 * pattern.w, 0));
  } else if (kind == 3) { // anyaman
    vec2 q = at * pattern.yz;
    float over = step(0.5, fract((floor(q.x) + floor(q.y)) * 0.5)) * 2.0 - 1.0;
    vec2 c = abs(fract(q) - 0.5);
    vec2 soft = fwidth(q) + 0.02;
    float warp = 1.0 - smoothstep(0.36 - soft.x, 0.36 + soft.x, c.x);
    float weft = 1.0 - smoothstep(0.36 - soft.y, 0.36 + soft.y, c.y);
    float strand = over > 0.0 ? max(warp, weft * 0.999) : max(weft, warp * 0.999);
    if (strand < 0.5) discard;
    float top = over > 0.0 ? warp : weft;
    shade = mix(0.55, 1.0, top) * (0.86 + 0.28 * noise(q * vec2(3.0, 3.0)));
    normal = normalize(normal + vec3(0, over * (fract(q.y) - 0.5) * 0.7, 0));
  } else if (kind == 4) { // serat kayu
    float grain = noise(vec2(p.x * 0.9 + p.z * 0.9, p.y * 0.05) * 5.0) * 0.6 + noise(vec2(p.x + p.z, p.y * 0.04) * 22.0) * 0.4;
    shade = mix(0.72, 1.12, grain);
  } else if (kind == 5) { // lapisan cetak 3D
    float layer = sin(at.y * 6.2832 * pattern.z);
    float fade = 1.0 - smoothstep(0.25, 0.9, fwidth(at.y * pattern.z));
    shade = 1.0 + layer * 0.07 * fade;
    normal = normalize(normal + vec3(0, layer * 0.16 * fade, 0));
  } else if (kind == 6) { // teraso
    vec2 q = vec2(atan(p.x, p.z) * 9.0, p.y * 0.62);
    float chip = smoothstep(0.6, 0.66, noise(q * 1.7 + 4.0));
    skin = mix(skin, lining, chip);
  } else if (kind == 7) { // kain
    float thread = noise(at * vec2(900.0, 220.0)) * 0.5 + noise(at * vec2(220.0, 900.0)) * 0.5;
    shade = 0.9 + thread * 0.2;
  }

  float facing = clamp(dot(normal, view), 0.0, 1.0);
  float edge = pow(1.0 - facing, 5.0);
  vec3 base = skin * shade;
  vec3 mirror = mix(vec3(0.045), base, metal);
  vec3 shine = mirror + (1.0 - mirror) * edge * (1.0 - rough * 0.7);

  vec3 toBulb = bulb - p;
  float far = dot(toBulb, toBulb);
  toBulb /= sqrt(far);
  float near = reach * reach / (far + reach * reach * 0.12);

  // Cahaya yang memantul di permukaan. Bagian yang menyala membuat pantulan ruangan kalah terang.
  float drown = 1.0 / (1.0 + 2.6 * through * dot(light, vec3(0.3)));
  vec3 matte = base * (1.0 - metal) * (1.0 - clear);
  vec3 sum = matte * mix(below, above, normal.y * 0.5 + 0.5);
  sum += matte * front * (0.35 + 0.65 * facing);
  sum += matte * sun * max(dot(normal, WINDOW), 0.0);
  sum += room(reflect(-view, normal), rough) * shine;
  sum *= drown;
  sum += matte * light * near * max(dot(normal, toBulb), 0.0) * shown;
  sum += (sun + above * 0.5) * gloss(normal, view, WINDOW, rough) * shine * max(dot(normal, WINDOW), 0.0);
  sum += light * near * gloss(normal, view, toBulb, max(rough, 0.16)) * shine * max(dot(normal, toBulb), 0.0) * shown;

  // Cahaya yang menembus dari dalam
  float across = abs(dot(normal, toBulb));
  float inner = 0.42 + 0.62 * near * across;
  vec3 tint = mix(base, sqrt(max(base, 0.0)), 0.35);
  sum += light * tint * through * inner * 0.82 * mix(0.6, 1.08, pow(facing, 0.7));

  float cover = 1.0, glint = 0.0;
  if (clear > 0.0) {
    cover = mix(1.0 - clear, 0.9, pow(1.0 - facing, 2.2));
    sum += base * light * 0.05 * near;
    sum = sum + base * (above + below) * 0.35 * cover;
    // Kilau jendela di kaca, siang dan malam. Di dinding belakangnya lebih samar.
    vec2 pane = max(abs(normal.xy - vec2(-0.6, 0.2)) - vec2(0.045, 0.24), 0.0);
    glint = (1.0 - smoothstep(0.02, 0.05, length(pane))) * (inside ? 0.1 : 0.6);
  }
  vec3 seen = pow(1.0 - exp(-sum * 1.6), vec3(1.0 / 2.2));
  ink = mix(vec4(seen * cover, cover), vec4(1.0), glint);
}`;

export function compile(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    const logs = gl.getAttachedShaders(program).map((shader) => gl.getShaderInfoLog(shader));
    throw new Error(`Shader gagal disusun: ${gl.getProgramInfoLog(program)} ${logs.join(" ")}`);
  }
  const at = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const { name } = gl.getActiveUniform(program, i);
    at[name.replace("[0]", "")] = gl.getUniformLocation(program, name);
  }
  return { program, at };
}

/** Siapkan pelukis lampu. Hasilnya null kalau perangkatnya tidak mendukung WebGL 2. */
export function makeLampPainter() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { antialias: true });
  if (!gl) return null;
  const { program, at } = compile(gl, VERTEX, FRAGMENT);
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const ready = new Map();

  function upload(mesh) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    for (const [name, size, offset] of [
      ["position", 3, 0],
      ["normal", 3, 12],
      ["weave", 2, 24],
    ]) {
      const place = gl.getAttribLocation(program, name);
      if (place < 0) continue;
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, size, gl.FLOAT, false, 32, offset);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(mesh.indices), gl.STATIC_DRAW);
    return { vao, count: mesh.indices.length };
  }

  return {
    canvas,
    get lost() {
      return gl.isContextLost();
    },
    /**
     * Lukis satu lampu. `scale` = piksel per satuan, `foot` = jarak lantai ke tepi bawah kanvas,
     * `room` = { above, below, sun } cahaya di sekitarnya.
     */
    paint(model, { width, height, scale, foot, light, room, spin = 0 }) {
      if (canvas.width < width) canvas.width = width;
      if (canvas.height < height) canvas.height = height;
      gl.viewport(0, canvas.height - height, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const [cp, sp] = [Math.cos(model.pitch), Math.sin(model.pitch)];
      const [cs, ss] = [Math.cos(spin), Math.sin(spin)];
      // Putar pada sumbu tegak dulu, lalu miringkan sedikit supaya bagian dalamnya terlihat.
      const turn = [cs, ss * sp, -ss * cp, 0, cp, sp, ss, -cs * sp, cs * cp];
      gl.uniformMatrix3fv(at.turn, false, turn);
      gl.uniform1f(at.middle, model.middle);
      gl.uniform4f(at.frame, (2 * scale) / width, (2 * scale) / height, 0, (2 * foot) / height - 1);
      const aim = (bulb) => {
        const [bx, by, bz] = bulb.at;
        const y = by - model.middle;
        gl.uniform3f(
          at.bulb,
          turn[0] * bx + turn[3] * y + turn[6] * bz,
          turn[1] * bx + turn[4] * y + turn[7] * bz + model.middle,
          turn[2] * bx + turn[5] * y + turn[8] * bz,
        );
        gl.uniform1f(at.reach, bulb.reach);
      };
      gl.uniform3fv(at.light, light);
      gl.uniform3fv(at.above, room.above);
      gl.uniform3fv(at.below, room.below);
      gl.uniform3fv(at.sun, room.sun);
      gl.uniform3fv(at.front, room.front);
      const parts = [...model.parts].sort((a, b) => (a.clear || 0) - (b.clear || 0));
      for (const part of parts) {
        let mesh = ready.get(part.mesh);
        if (!mesh) ready.set(part.mesh, (mesh = upload(part.mesh)));
        aim(part.bulb || model.bulb);
        gl.uniform3fv(at.colour, part.colour);
        gl.uniform3fv(at.lining, part.lining || part.colour);
        gl.uniform4f(at.stuff, part.metal || 0, part.rough ?? 0.5, part.glow || 0, part.clear || 0);
        gl.uniform4fv(at.pattern, part.pattern || [0, 1, 1, 1]);
        gl.uniform1f(at.shown, part.shown ?? 1);
        gl.bindVertexArray(mesh.vao);
        if (part.clear) {
          gl.enable(gl.BLEND);
          gl.depthMask(false);
          gl.enable(gl.CULL_FACE);
          for (const side of [gl.FRONT, gl.BACK]) {
            gl.cullFace(side);
            gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
          }
          gl.disable(gl.CULL_FACE);
          gl.depthMask(true);
          gl.disable(gl.BLEND);
        } else {
          gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
        }
      }
    },
  };
}

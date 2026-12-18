// Image processing for the sprite sheet maker. Pure canvas code, no React.

const CAP = 512; // largest side kept for source frames

const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

function toCanvas(src, w, h) {
  const s = Math.min(1, CAP / Math.max(w, h));
  const c = canvas(Math.round(w * s), Math.round(h * s));
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}

// ---------- sample character: 8-frame walk on green screen ----------
export function sampleFrames() {
  const frames = [];
  for (let k = 0; k < 8; k++) {
    const c = canvas(256, 256);
    const g = c.getContext('2d');
    g.fillStyle = '#3ddc84';
    g.fillRect(0, 0, 256, 256);
    const a = (k / 8) * Math.PI * 2;
    const sw = Math.sin(a);
    const hip = 170 - Math.abs(Math.cos(a)) * 6;
    const cx = 128;
    const leg = (ang, col) => {
      g.save(); g.translate(cx, hip); g.rotate(ang);
      g.fillStyle = col; g.beginPath(); g.roundRect(-9, 0, 18, 52, 8); g.fill();
      g.fillStyle = '#3b2a20'; g.beginPath(); g.roundRect(-11, 44, 28, 14, 6); g.fill();
      g.restore();
    };
    const arm = (ang, col) => {
      g.save(); g.translate(cx, hip - 58); g.rotate(ang);
      g.fillStyle = col; g.beginPath(); g.roundRect(-7, 0, 14, 46, 7); g.fill();
      g.fillStyle = '#f3c39a'; g.beginPath(); g.arc(0, 48, 8, 0, 7); g.fill();
      g.restore();
    };
    leg(-sw * 0.5, '#29466e');
    arm(sw * 0.6, '#c23a22');
    g.fillStyle = '#e8492b'; g.beginPath(); g.roundRect(cx - 24, hip - 66, 48, 72, 14); g.fill();
    g.fillStyle = '#ffffff33'; g.beginPath(); g.roundRect(cx - 18, hip - 60, 12, 56, 6); g.fill();
    leg(sw * 0.5, '#36598c');
    g.fillStyle = '#f3c39a'; g.beginPath(); g.arc(cx + 4, hip - 92, 28, 0, 7); g.fill();
    g.fillStyle = '#4a2c1d'; g.beginPath(); g.arc(cx, hip - 100, 29, Math.PI * 0.95, Math.PI * 2.05); g.fill();
    g.fillStyle = '#15171c'; g.beginPath(); g.arc(cx + 18, hip - 92, 4, 0, 7); g.fill();
    arm(-sw * 0.6, '#ff5a36');
    frames.push(c);
  }
  return frames;
}

// ---------- loading ----------
// Returns { frames, label, fps? }
export async function loadFiles(fileList, { nFrames, tStart, tEnd }, onProgress = () => {}) {
  let files = [...fileList];
  const f = files[0];
  if (f.type.startsWith('video/')) return loadVideo(f, nFrames, tStart, tEnd, onProgress);
  if (f.type === 'image/gif' && files.length === 1) return loadGif(f);
  files = files
    .filter((x) => x.type.startsWith('image/'))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const frames = [];
  for (const x of files) {
    const b = await createImageBitmap(x);
    frames.push(toCanvas(b, b.width, b.height));
  }
  return { frames, label: `ภาพ ${frames.length} ไฟล์ (เรียงตามชื่อไฟล์)` };
}

async function loadVideo(f, n, tStart, tEnd, onProgress) {
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.src = URL.createObjectURL(f);
  await new Promise((res, rej) => {
    v.onloadeddata = res;
    v.onerror = () => rej(new Error('เบราว์เซอร์เล่นวิดีโอนี้ไม่ได้'));
  });
  const s = Math.min(tStart, v.duration);
  const e = tEnd > s ? Math.min(tEnd, v.duration) : v.duration;
  const frames = [];
  for (let i = 0; i < n; i++) {
    v.currentTime = s + ((e - s) * i) / n + 0.001;
    await new Promise((r) => (v.onseeked = r));
    frames.push(toCanvas(v, v.videoWidth, v.videoHeight));
    onProgress(`ดึงเฟรม ${i + 1}/${n}`);
  }
  URL.revokeObjectURL(v.src);
  return { frames, label: `วิดีโอ ${f.name}: ${n} เฟรม จากวินาทีที่ ${s.toFixed(1)}–${e.toFixed(1)}` };
}

async function loadGif(f) {
  if (!('ImageDecoder' in window))
    throw new Error('เบราว์เซอร์นี้แยกเฟรม GIF ไม่ได้ ลองใช้ Chrome หรือ Edge หรือแปลงเป็น mp4 ก่อน');
  const d = new ImageDecoder({ data: await f.arrayBuffer(), type: 'image/gif' });
  await d.tracks.ready;
  const n = d.tracks.selectedTrack.frameCount;
  const frames = [];
  let dur = 0;
  for (let i = 0; i < n; i++) {
    const { image } = await d.decode({ frameIndex: i });
    dur += image.duration || 0;
    frames.push(toCanvas(image, image.displayWidth, image.displayHeight));
    image.close();
  }
  const fps = dur ? Math.max(1, Math.min(30, Math.round(n / (dur / 1e6)))) : undefined;
  return { frames, label: `GIF ${f.name}: ${n} เฟรม`, fps };
}

// Colour of the top-left pixel of a frame, or null if it is transparent.
export function cornerColor(c) {
  const p = c.getContext('2d').getImageData(0, 0, 1, 1).data;
  if (p[3] < 10) return null;
  return '#' + [p[0], p[1], p[2]].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// Default background-removal settings for a set of frames.
export function autoKey(frames) {
  const col = frames[0] && cornerColor(frames[0]);
  return col ? { mode: 'color', col, tol: 70, soft: 20 } : { mode: 'none', col: '#00ff00', tol: 70, soft: 20 };
}

// ---------- background removal ----------
// key: { mode: 'none' | 'color' | 'flood', col, tol, soft }
//  color: remove every pixel close to `col` (green screen)
//  flood: remove only background connected to the image border, so the same colour
//         inside the character survives; it follows gradual shading of the background
// Returns { c, box } where box is [x0,y0,x1,y1] of visible pixels or null.
export function keyFrame(src, key) {
  const w = src.width, h = src.height;
  const d = src.getContext('2d').getImageData(0, 0, w, h);
  const p = d.data;
  const { mode, col, tol, soft } = key;
  const kr = parseInt(col.slice(1, 3), 16), kg = parseInt(col.slice(3, 5), 16), kb = parseInt(col.slice(5, 7), 16);
  const clamp = (x) => Math.max(0, Math.min(255, x));
  const fade = (i, dist) => {
    if (dist <= tol) { p[i + 3] = 0; return; }
    if (dist >= tol + soft) return;
    const a = (dist - tol) / soft;
    p[i + 3] *= a;
    // pull the key colour out of the soft edge
    p[i] = clamp((p[i] - kr * (1 - a)) / a);
    p[i + 1] = clamp((p[i + 1] - kg * (1 - a)) / a);
    p[i + 2] = clamp((p[i + 2] - kb * (1 - a)) / a);
  };
  if (mode === 'color') {
    for (let i = 0; i < p.length; i += 4) fade(i, Math.hypot(p[i] - kr, p[i + 1] - kg, p[i + 2] - kb));
  } else if (mode === 'flood') {
    const seen = new Uint8Array(w * h), stack = [];
    const diff = (a, b) => Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]);
    for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
    const step = Math.max(4, tol / 4);
    const edge = [];
    while (stack.length) {
      const q = stack.pop();
      if (seen[q]) continue;
      seen[q] = 1;
      const x = q % w, y = (q / w) | 0, i = q * 4;
      if (p[i + 3] < 10) { // already transparent: keep walking
      } else if (Math.hypot(p[i] - kr, p[i + 1] - kg, p[i + 2] - kb) > tol * 1.6) { edge.push(q); continue; }
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx;
        if (!seen[n] && diff(i, n * 4) < step) stack.push(n);
        else if (!seen[n]) edge.push(n);
      }
      p[i + 3] = 0;
    }
    // soften the border between background and character
    for (const q of edge) if (p[q * 4 + 3]) fade(q * 4, Math.hypot(p[q * 4] - kr, p[q * 4 + 1] - kg, p[q * 4 + 2] - kb));
  }
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (p[(y * w + x) * 4 + 3] > 16) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  const c = canvas(w, h);
  c.getContext('2d').putImageData(d, 0, 0);
  return { c, box: x1 < 0 ? null : [x0, y0, x1 + 1, y1 + 1] };
}

// keyFrame for every frame of an animation, cached until frames or key settings change.
const keyCache = new WeakMap();
export function keyAnim(anim) {
  const sig = JSON.stringify(anim.key);
  const hit = keyCache.get(anim.frames);
  if (hit && hit.sig === sig) return hit.out;
  const out = anim.frames.map((f) => keyFrame(f, anim.key));
  keyCache.set(anim.frames, { sig, out });
  return out;
}

// Crop a keyed frame to its visible pixels.
export function cropKeyed({ c, box }) {
  if (!box) return c;
  const o = canvas(box[2] - box[0], box[3] - box[1]);
  o.getContext('2d').drawImage(c, -box[0], -box[1]);
  return o;
}

export function flipFrames(frames) {
  return frames.map((f) => {
    const c = canvas(f.width, f.height);
    const g = c.getContext('2d');
    g.translate(f.width, 0);
    g.scale(-1, 1);
    g.drawImage(f, 0, 0);
    return c;
  });
}

// Put a transparent character on a solid background (for the AI video model).
export function onBackground(img, color = '#00ff00', size = 768) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, size, size);
  const s = Math.min((size * 0.7) / img.width, (size * 0.8) / img.height);
  g.drawImage(img, (size - img.width * s) / 2, size * 0.9 - img.height * s, img.width * s, img.height * s);
  return c;
}

export const toDataUrl = (c) => c.toDataURL('image/png');
export async function fromDataUrl(url) {
  const b = await (await fetch(url)).blob();
  const bm = await createImageBitmap(b);
  return toCanvas(bm, bm.width, bm.height);
}
export async function fileToCanvas(file) {
  const bm = await createImageBitmap(file);
  return toCanvas(bm, bm.width, bm.height);
}

// ---------- style passes ----------
function quantize(g, n, sz) {
  if (!n) return;
  const d = g.getImageData(0, 0, sz, sz), p = d.data, px = [];
  for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 0) px.push([p[i], p[i + 1], p[i + 2]]);
  if (!px.length) return;
  // median cut
  const boxes = [px];
  while (boxes.length < n) {
    boxes.sort((a, b) => b.length - a.length);
    const b = boxes.shift();
    if (b.length < 2) { boxes.push(b); break; }
    const r = [0, 1, 2].map((c) => {
      let lo = 255, hi = 0;
      for (const q of b) { lo = Math.min(lo, q[c]); hi = Math.max(hi, q[c]); }
      return hi - lo;
    });
    const c = r.indexOf(Math.max(...r));
    b.sort((x, y) => x[c] - y[c]);
    boxes.push(b.slice(0, b.length >> 1), b.slice(b.length >> 1));
  }
  const pal = boxes.map((b) => [0, 1, 2].map((c) => (b.reduce((s, q) => s + q[c], 0) / b.length) | 0));
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    let best = 0, bd = 1e9;
    pal.forEach((q, j) => {
      const dd = (p[i] - q[0]) ** 2 + (p[i + 1] - q[1]) ** 2 + (p[i + 2] - q[2]) ** 2;
      if (dd < bd) { bd = dd; best = j; }
    });
    [p[i], p[i + 1], p[i + 2]] = pal[best];
    p[i + 3] = p[i + 3] > 127 ? 255 : 0;
  }
  g.putImageData(d, 0, 0);
}

function outline(g, sz) {
  const d = g.getImageData(0, 0, sz, sz), p = d.data, a = new Uint8Array(sz * sz);
  for (let i = 0; i < a.length; i++) a[i] = p[i * 4 + 3] > 127;
  for (let y = 0; y < sz; y++)
    for (let x = 0; x < sz; x++) {
      const i = y * sz + x;
      if (a[i]) continue;
      if ((x > 0 && a[i - 1]) || (x < sz - 1 && a[i + 1]) || (y > 0 && a[i - sz]) || (y < sz - 1 && a[i + sz])) {
        p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = 18;
        p[i * 4 + 3] = 255;
      }
    }
  g.putImageData(d, 0, 0);
}

// ---------- fit into cells ----------
// anims: [{ name, off:Set, ... }] ; keyedList: keyAnim(anim) for each.
// Each animation is measured in "character heights" (the height of its first frame, which
// is the standing pose for every preset) from its ground point, so a character keeps the
// same size in every row even when sources had different resolutions. All animations
// then share one box, so the feet sit on the same line in every cell.
// Returns [{ anim, cells: [{ c, i }] }].
export function renderAll(anims, keyedList, { cell, pad, px, cols, outline: line }) {
  const groups = anims.map((anim, a) => {
    const use = keyedList[a].map((k, i) => ({ ...k, i })).filter((k) => !anim.off.has(k.i) && k.box);
    if (!use.length) return { anim, use };
    const b0 = use[0].box;
    const refH = Math.max(1, b0[3] - b0[1]);
    const ax = (b0[0] + b0[2]) / 2;
    const ay = Math.max(...use.map((k) => k.box[3]));
    return { anim, use, refH, ax, ay };
  });
  let U = [1e9, 1e9, -1e9, -1e9];
  for (const g of groups)
    for (const k of g.use) {
      const b = k.box;
      U = [Math.min(U[0], (b[0] - g.ax) / g.refH), Math.min(U[1], (b[1] - g.ay) / g.refH),
        Math.max(U[2], (b[2] - g.ax) / g.refH), Math.max(U[3], (b[3] - g.ay) / g.refH)];
    }
  const uw = U[2] - U[0], uh = U[3] - U[1];
  const inner = cell - pad * 2;
  const S = uw > 0 ? Math.min(inner / uw, inner / uh) : 1; // cell pixels per character height
  const small = Math.max(4, Math.round(cell / px));
  return groups.map(({ anim, use, refH, ax, ay }) => ({
    anim,
    cells: use.map((k) => {
      const c = canvas(cell, cell);
      const g = c.getContext('2d');
      const f = S / refH; // source px -> cell px
      const dx = (cell - uw * S) / 2 + (-ax / refH - U[0]) * S;
      const dy = cell - pad - uh * S + (-ay / refH - U[1]) * S;
      const w = k.c.width * f, h = k.c.height * f;
      if (px > 1 || cols || line) {
        const t = canvas(small, small);
        const tg = t.getContext('2d', { willReadFrequently: true });
        const r = small / cell;
        tg.imageSmoothingQuality = 'high';
        tg.drawImage(k.c, dx * r, dy * r, w * r, h * r);
        if (px > 1 || cols) {
          const d = tg.getImageData(0, 0, small, small);
          for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0;
          tg.putImageData(d, 0, 0);
        }
        quantize(tg, cols, small);
        if (line) outline(tg, small);
        g.imageSmoothingEnabled = false;
        g.drawImage(t, 0, 0, cell, cell);
      } else {
        g.imageSmoothingQuality = 'high';
        g.drawImage(k.c, dx, dy, w, h);
      }
      return { c, i: k.i };
    }),
  }));
}

// ---------- sheet layout ----------
// Each animation starts on a new row and wraps after `ncol` columns (0 = one row each).
export function layoutSheet(groups, cell, ncol) {
  const maxN = Math.max(1, ...groups.map((g) => g.cells.length));
  const nc = ncol > 0 ? ncol : maxN;
  const items = [];
  let row = 0;
  for (const g of groups) {
    g.cells.forEach((cl, j) => items.push({ g, j, c: cl.c, x: (j % nc) * cell, y: (row + Math.floor(j / nc)) * cell }));
    row += Math.max(1, Math.ceil(g.cells.length / nc));
  }
  return { items, nc, nr: Math.max(1, row), w: nc * cell, h: Math.max(1, row) * cell };
}

export function drawSheet(target, lay) {
  target.width = lay.w;
  target.height = lay.h;
  const g = target.getContext('2d');
  g.clearRect(0, 0, lay.w, lay.h);
  for (const it of lay.items) g.drawImage(it.c, it.x, it.y);
}

const animName = (g, k) => (g.anim.name || 'anim' + k).replace(/[^\w-]+/g, '_');

// JSON hash read by Phaser, PixiJS and TexturePacker; frameTags as in Aseprite.
export function sheetMeta(groups, lay, cell, image = 'spritesheet.png') {
  const frames = {}, frameTags = [];
  let idx = 0;
  groups.forEach((g, k) => {
    const name = animName(g, k), from = idx;
    lay.items.filter((it) => it.g === g).forEach((it) => {
      frames[`${name}_${it.j}`] = {
        frame: { x: it.x, y: it.y, w: cell, h: cell },
        rotated: false, trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: cell, h: cell },
        sourceSize: { w: cell, h: cell },
        duration: Math.round(1000 / g.anim.fps),
      };
      idx++;
    });
    if (idx > from)
      frameTags.push({ name, from, to: idx - 1, direction: g.anim.ping ? 'pingpong' : 'forward', fps: g.anim.fps, loop: g.anim.loop });
  });
  return {
    frames,
    meta: { app: 'Sprite sheet maker', image, format: 'RGBA8888', size: { w: lay.w, h: lay.h }, scale: '1', frameTags },
  };
}

// Godot 4 SpriteFrames resource (.tres). Put the PNG next to it as res://<image>.
export function godotTres(groups, lay, cell, image = 'spritesheet.png') {
  const subs = [], anims = [];
  let id = 0;
  groups.forEach((g, k) => {
    const list = lay.items.filter((it) => it.g === g);
    if (!list.length) return;
    let order = list.map((it) => it);
    if (g.anim.ping && list.length > 2) order = order.concat(list.slice(1, -1).reverse());
    const refs = order.map((it) => {
      const key = it.x + ',' + it.y;
      let sub = subs.find((s) => s.key === key);
      if (!sub) {
        sub = { key, id: 'AtlasTexture_' + id++, x: it.x, y: it.y };
        subs.push(sub);
      }
      return `{\n"duration": 1.0,\n"texture": SubResource("${sub.id}")\n}`;
    });
    anims.push(`{\n"frames": [${refs.join(', ')}],\n"loop": ${g.anim.loop ? 'true' : 'false'},\n"name": &"${animName(g, k)}",\n"speed": ${g.anim.fps.toFixed(1)}\n}`);
  });
  return [
    `[gd_resource type="SpriteFrames" load_steps=${subs.length + 2} format=3]`,
    '',
    `[ext_resource type="Texture2D" path="res://${image}" id="1_sheet"]`,
    '',
    ...subs.map((s) => `[sub_resource type="AtlasTexture" id="${s.id}"]\natlas = ExtResource("1_sheet")\nregion = Rect2(${s.x}, ${s.y}, ${cell}, ${cell})\n`),
    '[resource]',
    `animations = [${anims.join(', ')}]`,
    '',
  ].join('\n');
}

// Animated GIF of one animation (transparent background).
export async function makeGif(cells, anim, scale = 1) {
  const { GIFEncoder, quantize: q, applyPalette } = await import('gifenc');
  const order = anim.ping && cells.length > 2 ? cells.concat(cells.slice(1, -1).reverse()) : cells;
  const size = cells[0].c.width * scale;
  const gif = GIFEncoder();
  const tmp = canvas(size, size);
  const g = tmp.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  for (const cl of order) {
    g.clearRect(0, 0, size, size);
    g.drawImage(cl.c, 0, 0, size, size);
    const { data } = g.getImageData(0, 0, size, size);
    const palette = q(data, 256, { format: 'rgba4444', oneBitAlpha: true });
    const index = applyPalette(data, palette, 'rgba4444');
    const ti = palette.findIndex((c) => c[3] === 0);
    gif.writeFrame(index, size, size, {
      palette, delay: 1000 / anim.fps, transparent: ti >= 0, transparentIndex: Math.max(0, ti),
      repeat: anim.loop ? 0 : -1,
    });
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}

// Save a file: through Claude's downloads capability when hosted as an artifact,
// otherwise a normal browser download.
export async function saveFile(name, blob) {
  const dl = window.claude?.use
    ? await Promise.race([window.claude.use('downloads'), new Promise((r) => setTimeout(() => r(null), 1500))])
    : null;
  if (dl) {
    await dl.save({ filename: name, data: blob });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

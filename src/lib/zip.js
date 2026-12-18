// Everything for a character in one ZIP: combined sheet, one sheet per animation,
// JSON atlases, Godot .tres, GIFs, sound effects and the showcase page.

import { zipSync, strToU8 } from 'fflate';
import { layoutSheet, drawSheet, sheetMeta, godotTres, makeGif } from './sprite.js';
import { showcaseHtml } from './showcase.js';
import { canvasBlob } from './store.js';

const u8 = async (blob) => new Uint8Array(await blob.arrayBuffer());
const dataUrl = (blob) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
const safe = (s) => String(s || 'anim').replace(/[^\w-]+/g, '_');

export async function buildZip({ groups, cell, ncol, base, char, gifScale = 2, onStatus = () => {} }) {
  const files = {};
  const c = document.createElement('canvas');
  // combined sheet
  const lay = layoutSheet(groups, cell, ncol);
  drawSheet(c, lay);
  const sheetBlob = await new Promise((r) => c.toBlob(r, 'image/png'));
  files[`${base}.png`] = await u8(sheetBlob);
  files[`${base}.json`] = strToU8(JSON.stringify(sheetMeta(groups, lay, cell, base + '.png'), null, 2));
  files[`${base}.tres`] = strToU8(godotTres(groups, lay, cell, base + '.png'));
  const items = [];
  for (const g of groups) {
    if (!g.cells.length) continue;
    const n = safe(g.anim.name);
    onStatus(`กำลังรวมไฟล์ท่า ${n}…`);
    const one = layoutSheet([g], cell, 0);
    const oc = document.createElement('canvas');
    drawSheet(oc, one);
    files[`animations/${n}.png`] = await u8(await new Promise((r) => oc.toBlob(r, 'image/png')));
    files[`animations/${n}.json`] = strToU8(JSON.stringify(sheetMeta([g], one, cell, n + '.png'), null, 2));
    const gif = await makeGif(g.cells, g.anim, gifScale);
    files[`gifs/${n}.gif`] = await u8(gif);
    let sfx = null;
    if (g.anim.sfx) {
      const ext = (g.anim.sfx.type || '').includes('mpeg') ? 'mp3' : 'wav';
      files[`sfx/${n}.${ext}`] = await u8(g.anim.sfx);
      sfx = await dataUrl(g.anim.sfx);
    }
    items.push({ name: g.anim.name, gif: await dataUrl(gif), fps: g.anim.fps, frames: g.cells.length, sfx });
  }
  const hero = await dataUrl(await canvasBlob(char.hero.clean));
  files['character.png'] = await u8(await canvasBlob(char.hero.clean));
  files['showcase.html'] = strToU8(showcaseHtml({ name: char.name, hero, sheet: await dataUrl(sheetBlob), items, cell }));
  files['README.txt'] = strToU8([
    `${char.name} — sprite sheet ${cell}x${cell}px`,
    '',
    `${base}.png + ${base}.json   รวมทุกท่า (Phaser / PixiJS / TexturePacker, frameTags แบบ Aseprite)`,
    `${base}.tres                  Godot 4: วางคู่กับ ${base}.png ที่ res:// แล้วลากใส่ AnimatedSprite2D`,
    'animations/                   sheet แยกทีละท่า (แถวเดียว)',
    'gifs/                         GIF ทีละท่า',
    'sfx/                          เสียงประกอบ (ถ้ามี)',
    'showcase.html                 หน้าโชว์ผลงาน เปิดในเบราว์เซอร์หรืออัปโหลดขึ้นเว็บเพื่อแชร์',
    `Unity: Sprite Mode = Multiple -> Sprite Editor -> Slice -> Grid By Cell Size = ${cell}x${cell}`,
  ].join('\n'));
  return new Blob([zipSync(files, { level: 6 })], { type: 'application/zip' });
}

export async function buildShowcase({ groups, cell, ncol, char, gifScale = 2 }) {
  const lay = layoutSheet(groups, cell, ncol);
  const c = document.createElement('canvas');
  drawSheet(c, lay);
  const items = [];
  for (const g of groups) {
    if (!g.cells.length) continue;
    items.push({ name: g.anim.name, gif: await dataUrl(await makeGif(g.cells, g.anim, gifScale)), fps: g.anim.fps, frames: g.cells.length, sfx: g.anim.sfx ? await dataUrl(g.anim.sfx) : null });
  }
  const hero = await dataUrl(await canvasBlob(char.hero.clean));
  return new Blob([showcaseHtml({ name: char.name, hero, sheet: c.toDataURL('image/png'), items, cell })], { type: 'text/html' });
}

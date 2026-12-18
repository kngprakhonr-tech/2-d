// Saved library in the browser (IndexedDB): characters, assets, movesets, cutscenes.
// Canvases are stored as PNG blobs. Nothing leaves the computer.

import { get, set, del } from 'idb-keyval';
import { DEFAULT_MOVESETS } from './presets.js';

// ---------- canvas <-> blob ----------
const blobCache = new WeakMap(); // canvas -> Promise<Blob>, so unchanged frames aren't re-encoded
export function canvasBlob(c) {
  let p = blobCache.get(c);
  if (!p) {
    p = new Promise((r) => c.toBlob(r, 'image/png'));
    blobCache.set(c, p);
  }
  return p;
}
export async function blobCanvas(b) {
  const bm = await createImageBitmap(b);
  const c = document.createElement('canvas');
  c.width = bm.width;
  c.height = bm.height;
  c.getContext('2d').drawImage(bm, 0, 0);
  bm.close?.();
  blobCache.set(c, Promise.resolve(b));
  return c;
}

const thumb = (c, size = 96) => {
  const t = document.createElement('canvas');
  t.width = t.height = size;
  const s = Math.min(size / c.width, size / c.height);
  t.getContext('2d').drawImage(c, (size - c.width * s) / 2, (size - c.height * s) / 2, c.width * s, c.height * s);
  return t.toDataURL('image/png');
};

// ---------- characters ----------
// In memory: { id, name, view, hero: { raw, key, clean, label }, anims: [{ id, name, label, frames: canvas[],
//              off: Set, fps, ping, loop, key, gen, sfx: Blob|null }] }
export const listChars = async () => (await get('chars')) || [];

async function serialize(ch) {
  return {
    id: ch.id, name: ch.name, view: ch.view,
    hero: { raw: await canvasBlob(ch.hero.raw), key: ch.hero.key, label: ch.hero.label },
    anims: await Promise.all(ch.anims.map(async (a) => ({
      id: a.id, name: a.name, label: a.label, frames: await Promise.all(a.frames.map(canvasBlob)),
      off: [...a.off], fps: a.fps, ping: a.ping, loop: a.loop, key: a.key, gen: a.gen || null, sfx: a.sfx || null,
    }))),
  };
}

export async function saveChar(ch) {
  const rec = await serialize(ch);
  await set('char:' + ch.id, rec);
  const index = (await listChars()).filter((x) => x.id !== ch.id);
  index.unshift({ id: ch.id, name: ch.name, view: ch.view, thumb: thumb(ch.hero.clean), anims: ch.anims.map((a) => a.name), updated: Date.now() });
  await set('chars', index);
  return index;
}

// makeHero(rawCanvas, label, key) is passed in to avoid a circular import
export async function loadChar(id, makeHero) {
  const rec = await get('char:' + id);
  if (!rec) return null;
  return {
    id: rec.id, name: rec.name, view: rec.view || 'side',
    hero: makeHero(await blobCanvas(rec.hero.raw), rec.hero.label, rec.hero.key),
    anims: await Promise.all(rec.anims.map(async (a) => ({
      ...a, frames: await Promise.all(a.frames.map(blobCanvas)), off: new Set(a.off),
    }))),
  };
}

export async function deleteChar(id) {
  await del('char:' + id);
  const index = (await listChars()).filter((x) => x.id !== id);
  await set('chars', index);
  return index;
}

// ---------- assets ----------
// { id, name, folder, created, image: Blob, frames?: Blob[], fps? }
export const DEFAULT_FOLDERS = ['Equipment', 'Items', 'Effects', 'Props'];
export const listAssets = async () => (await get('assets')) || [];
export async function saveAsset(a) {
  const list = (await listAssets()).filter((x) => x.id !== a.id);
  list.unshift(a);
  await set('assets', list);
  return list;
}
export async function deleteAsset(id) {
  const list = (await listAssets()).filter((x) => x.id !== id);
  await set('assets', list);
  return list;
}
export const listFolders = async () => (await get('folders')) || DEFAULT_FOLDERS;
export const saveFolders = (f) => set('folders', f);

// ---------- movesets (batch mode) ----------
export const listMovesets = async () => (await get('movesets')) || DEFAULT_MOVESETS;
export const saveMovesets = (m) => set('movesets', m);

// ---------- cutscenes ----------
// { id, prompt, created, video: Blob, audio: bool }
export const listCutscenes = async () => (await get('cutscenes')) || [];
export async function saveCutscene(c) {
  const list = [c, ...(await listCutscenes()).filter((x) => x.id !== c.id)];
  await set('cutscenes', list);
  return list;
}
export async function deleteCutscene(id) {
  const list = (await listCutscenes()).filter((x) => x.id !== id);
  await set('cutscenes', list);
  return list;
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

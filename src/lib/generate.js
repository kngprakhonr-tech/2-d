// Make the frames of one animation for a character — shared by the editor,
// "regenerate", batch mode and the chat assistant.

import { loadFiles, autoKey, flipFrames, onBackground, toDataUrl } from './sprite.js';
import { quickMotion } from './motion.js';
import { findPreset, findDir, videoPrompt } from './presets.js';
import * as api from './api.js';

export const NO_KEY = { mode: 'none', col: '#00ff00', tol: 70, soft: 20 };

export function animName(gen) {
  const base = gen.presetId === 'custom'
    ? (gen.custom || 'custom').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 2).join('_') || 'custom'
    : gen.presetId;
  const first = gen.view === 'iso' ? 'se' : 'right';
  return gen.dirId === first ? base : base + '_' + gen.dirId;
}

// gen: { presetId, dirId, custom, method: 'ai'|'quick', frames, loopFrame, first?: canvas, last?: canvas }
// hero: { clean } ; view: 'side'|'iso'
// Returns a partial animation: { name, label, frames, key, fps, ping, loop, gen }
export async function generateAnim(hero, view, gen, onStatus = () => {}) {
  const p = findPreset(gen.presetId);
  const dir = findDir(view, gen.dirId);
  const saved = { presetId: gen.presetId, dirId: dir.id, custom: gen.custom || '', method: gen.method, frames: gen.frames, loopFrame: !!gen.loopFrame, view };
  const base = { name: animName(saved), fps: p.fps, ping: p.ping, loop: p.loop, gen: saved };

  if (gen.method === 'quick') {
    if (p.id === 'custom' || dir.ai) throw new Error('ท่ากำหนดเองและทิศที่ต้องหมุนตัว ต้องใช้โหมด AI');
    const fr = quickMotion(hero.clean, p.id, gen.frames);
    return { ...base, frames: dir.mirror ? flipFrames(fr) : fr, key: NO_KEY, label: `แบบเร็ว: ${p.label} · ${dir.label}` };
  }

  const action = p.id === 'custom' ? gen.custom : p.prompt;
  if (!action?.trim()) throw new Error('พิมพ์บรรยายท่าทางก่อน');
  const start = onBackground(gen.first || hero.clean);
  // end frame: a chosen one, or the start pose again so the loop closes cleanly
  const tail = gen.last ? onBackground(gen.last) : gen.loopFrame && p.loop ? start : null;
  onStatus(`AI กำลังสร้างท่า ${base.name} (อาจใช้ 1–5 นาที)…`);
  const video = await api.animate(toDataUrl(start), videoPrompt(action, dir), tail && toDataUrl(tail));
  const file = new File([video], base.name + '.mp4', { type: video.type || 'video/mp4' });
  const res = await loadFiles([file], { nFrames: gen.frames, tStart: 0, tEnd: 0 }, onStatus);
  const frames = dir.mirror ? flipFrames(res.frames) : res.frames;
  return { ...base, frames, key: autoKey(frames), label: `AI: ${p.label} · ${dir.label}`, video };
}

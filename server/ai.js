// AI calls to fal.ai, shared by the REST API (index.js) and the MCP server (mcp.js).
// Model ids can be changed in .env without touching code.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fal } from '@fal-ai/client';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// tiny .env loader (no extra dependency)
const envFile = path.join(root, '.env');
if (fs.existsSync(envFile))
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }

export const KEY = process.env.FAL_KEY || '';
export const MODELS = {
  image: process.env.MODEL_IMAGE || 'fal-ai/flux/schnell', // text -> image
  video: process.env.MODEL_VIDEO || 'fal-ai/kling-video/v2.1/standard/image-to-video', // image -> video
  // image + end image -> video (used for "first & last frame", which makes loops close cleanly)
  videoLoop: process.env.MODEL_VIDEO_LOOP || 'fal-ai/kling-video/v2.1/pro/image-to-video',
  textVideo: process.env.MODEL_TEXT_VIDEO || 'fal-ai/kling-video/v2.1/master/text-to-video', // cutscenes
  removeBg: process.env.MODEL_REMOVE_BG || 'fal-ai/birefnet',
  sfx: process.env.MODEL_SFX || 'fal-ai/mmaudio-v2/text-to-audio', // sound effect from text
  videoAudio: process.env.MODEL_VIDEO_AUDIO || 'fal-ai/mmaudio-v2', // soundtrack for a video
};
if (KEY) fal.config({ credentials: KEY });

export class AiOff extends Error {}
const need = () => { if (!KEY) throw new AiOff('AI ปิดอยู่: ยังไม่ได้ตั้งค่า FAL_KEY บนเซิร์ฟเวอร์'); };

// ---------- bytes helpers ----------
export function parseDataUrl(dataUrl) {
  const m = /^data:([^;]+);base64,(.+)$/s.exec(dataUrl || '');
  if (!m) throw new Error('ไฟล์ต้องเป็น data URL (data:...;base64,...)');
  return { type: m[1], buf: Buffer.from(m[2], 'base64') };
}
export const toDataUrl = ({ buf, type }) => `data:${type};base64,${buf.toString('base64')}`;

async function upload({ buf, type }) {
  return fal.storage.upload(new Blob([buf], { type }));
}
async function fetchBytes(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('ดาวน์โหลดผลลัพธ์ไม่ได้ (' + r.status + ')');
  return { buf: Buffer.from(await r.arrayBuffer()), type: r.headers.get('content-type') || 'application/octet-stream' };
}
const run = (model, input) => fal.subscribe(model, { input }).then((r) => r.data);

// ---------- prompts ----------
export const VIEW = {
  side: 'side view facing right',
  iso: 'isometric three-quarter top-down view, facing toward the bottom-right of the image',
};
const GREEN = 'flat solid pure green (#00FF00) background, no shadow, no ground, no text';

// ---------- operations ----------
// kind: 'character' | 'asset' ; view: 'side' | 'iso'
export async function genImage(prompt, { kind = 'character', view = 'side' } = {}) {
  need();
  const full = kind === 'character'
    ? `${prompt}. Full body 2D game character, centered, whole body visible with space around it, ${VIEW[view] || VIEW.side}, ${GREEN}`
    : `${prompt}. Single 2D game asset (item, prop or effect), centered, whole object visible with space around it, ${GREEN}`;
  const out = await run(MODELS.image, { prompt: full, image_size: 'square_hd', num_images: 1 });
  const url = out.images?.[0]?.url;
  if (!url) throw new Error('โมเดลไม่ได้ส่งภาพกลับมา');
  return fetchBytes(url);
}

export async function removeBg(img) {
  need();
  const out = await run(MODELS.removeBg, { image_url: await upload(img) });
  const url = out.image?.url;
  if (!url) throw new Error('โมเดลไม่ได้ส่งภาพกลับมา');
  return fetchBytes(url);
}

// img: {buf,type} start frame; tail: optional end frame (same pose = clean loop)
export async function animate(img, prompt, { tail, duration = 5 } = {}) {
  need();
  const input = {
    image_url: await upload(img),
    prompt,
    duration: String(duration),
    negative_prompt: 'camera movement, zoom, pan, background change, extra characters, text, blur',
  };
  let model = MODELS.video;
  if (tail) { input.tail_image_url = await upload(tail); model = MODELS.videoLoop; }
  const out = await run(model, input);
  const url = out.video?.url;
  if (!url) throw new Error('โมเดลไม่ได้ส่งวิดีโอกลับมา');
  return fetchBytes(url);
}

// cutscene: text (+ optional reference image) -> video, optional soundtrack
export async function cutscene(prompt, { image, duration = 5, audio = false, audioPrompt = '' } = {}) {
  need();
  let video;
  if (image) video = await animate(image, prompt + '. Cinematic camera, game cutscene.', { duration });
  else {
    const out = await run(MODELS.textVideo, { prompt: prompt + '. Cinematic game cutscene.', duration: String(duration) });
    if (!out.video?.url) throw new Error('โมเดลไม่ได้ส่งวิดีโอกลับมา');
    video = await fetchBytes(out.video.url);
  }
  if (!audio) return video;
  const out = await run(MODELS.videoAudio, { video_url: await upload({ ...video, type: 'video/mp4' }), prompt: audioPrompt || prompt });
  if (!out.video?.url) throw new Error('โมเดลเสียงไม่ได้ส่งวิดีโอกลับมา');
  return fetchBytes(out.video.url);
}

// sound effect for an animation
export async function sfx(prompt, { duration = 2 } = {}) {
  need();
  const out = await run(MODELS.sfx, { prompt, duration: Math.max(1, Math.min(10, +duration || 2)) });
  const url = out.audio?.url || out.audio_file?.url;
  if (!url) throw new Error('โมเดลไม่ได้ส่งเสียงกลับมา');
  return fetchBytes(url);
}

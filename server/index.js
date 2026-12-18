// Backend for Sprite sheet maker.
// - Keeps API keys on the server (never in the browser)
// - Proxies AI calls (fal.ai) and the chat assistant (Claude)
// - REST API for other programs, the Godot / Unity plugins
// - Serves the built React app from dist/ in production
//
// Run:  npm start   (keys in .env, see .env.example)

import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import * as ai from './ai.js';
import { videoToSheet, onGreen } from './pipeline.js';
import { chatStep, chatError, chatConfigured } from './chat.js';
import { findPreset, findDir, videoPrompt } from '../src/lib/presets.js';

const app = express();
app.use(express.json({ limit: '40mb' }));

const wrap = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (e) {
    if (e instanceof ai.AiOff) return res.status(503).json({ error: e.message });
    console.error(e);
    res.status(502).json({ error: e.body?.detail ? JSON.stringify(e.body.detail) : e.message });
  }
};
const text = (v, max = 2000) => String(v ?? '').slice(0, max);
const sendBytes = (res, { buf, type }, fallback) => res.type(type && type !== 'application/octet-stream' ? type : fallback).send(buf);

// GET /api/health -> { ai, chat, models }
app.get('/api/health', (req, res) => res.json({ ai: Boolean(ai.KEY), chat: chatConfigured(), models: ai.MODELS }));

// POST /api/character { prompt, view? } -> { image: dataURL }
app.post('/api/character', wrap(async (req, res) => {
  const prompt = text(req.body.prompt, 1000);
  if (!prompt) return res.status(400).json({ error: 'ต้องมี prompt' });
  res.json({ image: ai.toDataUrl(await ai.genImage(prompt, { kind: 'character', view: req.body.view })) });
}));

// POST /api/asset { prompt } -> { image: dataURL }
app.post('/api/asset', wrap(async (req, res) => {
  const prompt = text(req.body.prompt, 1000);
  if (!prompt) return res.status(400).json({ error: 'ต้องมี prompt' });
  res.json({ image: ai.toDataUrl(await ai.genImage(prompt, { kind: 'asset' })) });
}));

// POST /api/remove-bg { image: dataURL } -> { image: dataURL (PNG with transparency) }
app.post('/api/remove-bg', wrap(async (req, res) => {
  res.json({ image: ai.toDataUrl(await ai.removeBg(ai.parseDataUrl(req.body.image))) });
}));

// POST /api/animate { image: dataURL, prompt, tail?: dataURL, duration? } -> video/mp4
app.post('/api/animate', wrap(async (req, res) => {
  const prompt = text(req.body.prompt);
  if (!prompt) return res.status(400).json({ error: 'ต้องมี prompt' });
  const tail = req.body.tail ? ai.parseDataUrl(req.body.tail) : undefined;
  sendBytes(res, await ai.animate(ai.parseDataUrl(req.body.image), prompt, { tail, duration: req.body.duration }), 'video/mp4');
}));

// POST /api/cutscene { prompt, image?: dataURL, audio?: bool, audioPrompt?, duration? } -> video/mp4
app.post('/api/cutscene', wrap(async (req, res) => {
  const prompt = text(req.body.prompt);
  if (!prompt) return res.status(400).json({ error: 'ต้องมี prompt' });
  const image = req.body.image ? ai.parseDataUrl(req.body.image) : undefined;
  sendBytes(res, await ai.cutscene(prompt, {
    image, audio: Boolean(req.body.audio), audioPrompt: text(req.body.audioPrompt), duration: req.body.duration,
  }), 'video/mp4');
}));

// POST /api/sfx { prompt, duration? } -> audio
app.post('/api/sfx', wrap(async (req, res) => {
  const prompt = text(req.body.prompt, 500);
  if (!prompt) return res.status(400).json({ error: 'ต้องมี prompt' });
  sendBytes(res, await ai.sfx(prompt, { duration: req.body.duration }), 'audio/wav');
}));

// POST /api/sprite — whole pipeline in one call, for plugins and scripts.
// { image: dataURL or base64 PNG, preset?: 'walk'..., action?: custom English text,
//   view?: 'side'|'iso', direction?, frames?, cell?, cols?, name?, loop_frame?: bool }
// -> { png: base64, json: {...}, cols, rows }
app.post('/api/sprite', wrap(async (req, res) => {
  const b = req.body;
  const raw = String(b.image || '');
  const img = raw.startsWith('data:') ? ai.parseDataUrl(raw) : { type: 'image/png', buf: Buffer.from(raw, 'base64') };
  if (!img.buf.length) return res.status(400).json({ error: 'ต้องมี image' });
  const p = findPreset(b.preset || (b.action ? 'custom' : 'idle'));
  const dir = findDir(b.view === 'iso' ? 'iso' : 'side', b.direction);
  const action = p.id === 'custom' ? text(b.action) : p.prompt;
  if (!action) return res.status(400).json({ error: 'ท่ากำหนดเองต้องมี action' });
  const start = { type: 'image/png', buf: await onGreen(img.buf) };
  const video = await ai.animate(start, videoPrompt(action, dir), { tail: b.loop_frame && p.loop ? start : undefined });
  const name = text(b.name || p.id + '_' + dir.id, 40).replace(/[^\w-]+/g, '_');
  const r = await videoToSheet(video.buf, {
    frames: b.frames || p.frames, cell: b.cell || 128, cols: b.cols || 0, name, fps: p.fps, loop: p.loop, flip: Boolean(dir.mirror),
  });
  res.json({ png: r.png.toString('base64'), json: r.meta, cols: r.cols, rows: r.rows });
}));

// POST /api/chat { messages } -> { content, stop_reason, stop_details }
app.post('/api/chat', async (req, res) => {
  try {
    if (!Array.isArray(req.body.messages)) return res.status(400).json({ error: 'ต้องมี messages' });
    res.json(await chatStep(req.body.messages));
  } catch (e) {
    const [status, error] = chatError(e);
    console.error(e);
    res.status(status).json({ error });
  }
});

// production: serve the built app
const dist = path.join(ai.root, 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const port = +process.env.PORT || 8787;
app.listen(port, () => console.log(
  `Sprite sheet maker server: http://localhost:${port}  (AI ${ai.KEY ? 'เปิด' : 'ปิด: ไม่มี FAL_KEY'}, แชท ${chatConfigured() ? 'เปิด' : 'ปิด: ไม่มี key ของ Claude'})`));

// Video -> sprite sheet without a browser, using ffmpeg (bundled by ffmpeg-static).
// Used by the MCP server and the Godot / Unity plugins through POST /api/sprite.
// The browser app has its own, finer pipeline (src/lib/sprite.js).

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ffmpegPath from 'ffmpeg-static';

function ffmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(ffmpegPath, ['-hide_banner', ...args]);
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve(err) : reject(new Error('ffmpeg: ' + err.split('\n').slice(-4).join(' ')))));
  });
}

async function duration(file) {
  // `ffmpeg -i` exits with an error (no output file) but prints the duration
  const info = await ffmpeg(['-i', file, '-f', 'null', '-t', '0.01', '-']).catch((e) => e.message);
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(info);
  return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : 5;
}

// video: Buffer (mp4). Returns { png: Buffer, meta } — meta is the same JSON hash format as the app.
export async function videoToSheet(video, {
  frames = 8, cell = 128, cols = 0, key = '00ff00', similarity = 0.3, blend = 0.08,
  name = 'anim', fps = 10, loop = true, trim = 0.15, flip = false,
} = {}) {
  frames = Math.max(2, Math.min(64, frames | 0));
  cell = Math.max(16, Math.min(512, cell | 0));
  const nc = cols > 0 ? Math.min(cols, frames) : frames;
  const nr = Math.ceil(frames / nc);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sprite-'));
  try {
    const src = path.join(dir, 'in.mp4');
    const out = path.join(dir, 'sheet.png');
    fs.writeFileSync(src, video);
    const len = await duration(src);
    // character fills ~80% of the AI video; crop the outer margin, then fit into square cells
    const vf = [
      `fps=${(frames / len).toFixed(4)}`,
      ...(flip ? ['hflip'] : []),
      `crop=iw*${1 - trim}:ih*${1 - trim / 2}:iw*${trim / 2}:0`,
      `colorkey=0x${key.replace('#', '')}:${similarity}:${blend}`,
      'format=rgba',
      `scale=${cell}:${cell}:force_original_aspect_ratio=decrease`,
      `pad=${cell}:${cell}:(ow-iw)/2:oh-ih:color=black@0`,
      `tile=${nc}x${nr}`,
    ].join(',');
    await ffmpeg(['-y', '-i', src, '-vf', vf, '-frames:v', '1', out]);
    const png = fs.readFileSync(out);
    const ms = Math.round(1000 / fps);
    const meta = { frames: {}, meta: { app: 'Sprite sheet maker', image: name + '.png', format: 'RGBA8888', size: { w: nc * cell, h: nr * cell }, scale: '1', frameTags: [{ name, from: 0, to: frames - 1, direction: 'forward', fps, loop }] } };
    for (let j = 0; j < frames; j++)
      meta.frames[`${name}_${j}`] = {
        frame: { x: (j % nc) * cell, y: Math.floor(j / nc) * cell, w: cell, h: cell },
        rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w: cell, h: cell }, sourceSize: { w: cell, h: cell }, duration: ms,
      };
    return { png, meta, cols: nc, rows: nr };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// Put an image (any size, transparent or not) on a green square, as the video model expects.
export async function onGreen(img, size = 768) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sprite-'));
  try {
    const src = path.join(dir, 'in'), out = path.join(dir, 'out.png');
    fs.writeFileSync(src, img);
    await ffmpeg(['-y', '-f', 'lavfi', '-i', `color=c=0x00ff00:s=${size}x${size}`, '-i', src, '-filter_complex',
      `[1]scale=${Math.round(size * 0.7)}:${Math.round(size * 0.8)}:force_original_aspect_ratio=decrease[c];[0][c]overlay=(W-w)/2:H*0.9-h:format=auto`,
      '-frames:v', '1', out]);
    return fs.readFileSync(out);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

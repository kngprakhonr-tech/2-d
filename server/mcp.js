#!/usr/bin/env node
// MCP server: lets AI coding assistants (Claude Code, Cursor, ...) make sprites directly.
// Runs over stdio and writes files into the folder the assistant names (default: ./sprites).
//
// Claude Code:  claude mcp add sprite-maker -- node /full/path/to/server/mcp.js
// Needs FAL_KEY in .env next to package.json (same as the web server).

import fs from 'node:fs';
import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import * as ai from './ai.js';
import { videoToSheet, onGreen } from './pipeline.js';
import { PRESETS, DIRECTIONS, findPreset, findDir, videoPrompt } from '../src/lib/presets.js';

const server = new McpServer({ name: 'sprite-maker', version: '1.0.0' });

const outDir = (d) => {
  const dir = path.resolve(d || 'sprites');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
};
const safe = (s) => String(s || 'sprite').replace(/[^\w-]+/g, '_').slice(0, 60);
const ok = (text) => ({ content: [{ type: 'text', text }] });
const fail = (e) => ({ isError: true, content: [{ type: 'text', text: e.message }] });
const extOf = (type) => (type.includes('png') ? 'png' : type.includes('jpeg') ? 'jpg' : type.includes('webp') ? 'webp' : 'png');

server.registerTool('generate_character', {
  title: 'Generate character',
  description: 'Draw a full-body 2D game character from a description, on a green background ready for animation. Saves a PNG and returns its path.',
  inputSchema: {
    description: z.string().describe('What the character looks like'),
    name: z.string().describe('File name without extension'),
    view: z.enum(['side', 'iso']).default('side').describe('side-scroller or isometric'),
    out_dir: z.string().optional().describe('Folder to save into (default ./sprites)'),
  },
}, async ({ description, name, view, out_dir }) => {
  try {
    const img = await ai.genImage(description, { kind: 'character', view });
    const file = path.join(outDir(out_dir), safe(name) + '.' + extOf(img.type));
    fs.writeFileSync(file, img.buf);
    return ok(`Saved ${file}`);
  } catch (e) { return fail(e); }
});

server.registerTool('generate_asset', {
  title: 'Generate asset',
  description: 'Draw a single game asset (item, equipment, effect or prop). Saves a PNG and returns its path.',
  inputSchema: {
    description: z.string(),
    name: z.string(),
    remove_background: z.boolean().default(true),
    out_dir: z.string().optional(),
  },
}, async ({ description, name, remove_background, out_dir }) => {
  try {
    let img = await ai.genImage(description, { kind: 'asset' });
    if (remove_background) img = await ai.removeBg(img);
    const file = path.join(outDir(out_dir), safe(name) + '.png');
    fs.writeFileSync(file, img.buf);
    return ok(`Saved ${file}`);
  } catch (e) { return fail(e); }
});

server.registerTool('create_spritesheet', {
  title: 'Create sprite sheet',
  description: 'Animate a character image and save a sprite sheet PNG plus a JSON atlas (Phaser / PixiJS / TexturePacker format). ' +
    `Presets: ${PRESETS.map((p) => p.id).join(', ')}. Side directions: ${DIRECTIONS.side.map((d) => d.id).join(', ')}. ` +
    `Iso directions: ${DIRECTIONS.iso.map((d) => d.id).join(', ')}. Takes 1-5 minutes and uses AI credits.`,
  inputSchema: {
    image_path: z.string().describe('Character image (PNG/JPG)'),
    preset: z.enum(PRESETS.map((p) => p.id)).default('idle'),
    action: z.string().optional().describe('English description, only for preset "custom"'),
    view: z.enum(['side', 'iso']).default('side'),
    direction: z.string().optional(),
    frames: z.number().int().min(2).max(64).optional(),
    cell: z.number().int().min(16).max(512).default(128).describe('Cell size in pixels'),
    cols: z.number().int().min(0).max(64).default(0).describe('Columns (0 = one row)'),
    out_dir: z.string().optional(),
  },
}, async ({ image_path, preset, action, view, direction, frames, cell, cols, out_dir }) => {
  try {
    const p = findPreset(preset);
    const dir = findDir(view, direction);
    const act = p.id === 'custom' ? action : p.prompt;
    if (!act) throw new Error('preset "custom" needs an action');
    const start = { type: 'image/png', buf: await onGreen(fs.readFileSync(image_path)) };
    const video = await ai.animate(start, videoPrompt(act, dir));
    const name = safe(path.basename(image_path, path.extname(image_path)) + '_' + p.id + '_' + dir.id);
    const r = await videoToSheet(video.buf, { frames: frames || p.frames, cell, cols, name, fps: p.fps, loop: p.loop, flip: Boolean(dir.mirror) });
    const d = outDir(out_dir);
    fs.writeFileSync(path.join(d, name + '.png'), r.png);
    fs.writeFileSync(path.join(d, name + '.json'), JSON.stringify(r.meta, null, 2));
    return ok(`Saved ${path.join(d, name + '.png')} and ${name}.json (${r.cols}x${r.rows} cells of ${cell}px, ${p.fps} fps)`);
  } catch (e) { return fail(e); }
});

server.registerTool('create_cutscene', {
  title: 'Create cutscene',
  description: 'Make a short cinematic video from text, optionally starting from an image and with generated sound. Saves an MP4.',
  inputSchema: {
    prompt: z.string(),
    name: z.string(),
    image_path: z.string().optional(),
    audio: z.boolean().default(false),
    out_dir: z.string().optional(),
  },
}, async ({ prompt, name, image_path, audio, out_dir }) => {
  try {
    const image = image_path ? { type: 'image/png', buf: fs.readFileSync(image_path) } : undefined;
    const v = await ai.cutscene(prompt, { image, audio });
    const file = path.join(outDir(out_dir), safe(name) + '.mp4');
    fs.writeFileSync(file, v.buf);
    return ok(`Saved ${file}`);
  } catch (e) { return fail(e); }
});

await server.connect(new StdioServerTransport());

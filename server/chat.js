// Chat assistant (like AutoSprite's "Spryte"), on the Claude Messages API.
//
// The tools act on the character library, which lives in the browser (IndexedDB),
// so the browser runs the tool-use loop: it POSTs the conversation here, this module
// makes ONE Messages API call and returns the response; if Claude asked for tools,
// the browser runs them and POSTs again with the tool results appended.
// The server keeps the API key and the fixed system prompt + tool list.

import Anthropic from '@anthropic-ai/sdk';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MODEL = process.env.CHAT_MODEL || 'claude-opus-5-5';

// Credentials: ANTHROPIC_API_KEY, or a profile from `ant auth login` (the SDK finds it itself).
export const chatConfigured = () =>
  Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN ||
    fs.existsSync(path.join(os.homedir(), '.config', 'anthropic')));

let client;
const getClient = () => (client ??= new Anthropic());

const SYSTEM = `You are the assistant inside Sprite sheet maker, a personal tool that turns game characters into sprite sheets.
Reply in the user's language (often Thai). Keep replies short and practical.

What you can do with tools:
- create_character: draw a new character from a description (costs AI credits), or use the image the user attached.
- animate_character: add an animation (idle, walk, run, jump, attack, hurt, death, or a custom action) to a character.
- create_asset: draw an item, prop or effect into the asset library.
- list_characters: see the user's characters and their animations.
- open_character: show a character in the editor.

Guidance:
- When the user asks for "the whole set" or a full moveset, create the character first, then animate idle, walk, run, jump, attack, hurt and death one call at a time.
- Directions: "right" uses the image as is, "left" mirrors it, "front" and "back" need AI. In isometric view use the eight compass directions.
- method "ai" moves arms and legs but costs credits and takes 1-5 minutes per animation; "quick" only moves the whole image and is free and instant. If AI is off, use "quick" and say so.
- If a tool returns an error, tell the user plainly what failed and what they can do; do not retry the same call more than once.
- Custom actions must be described in English in custom_action, even when the user wrote Thai.`;

const TOOLS = [
  {
    name: 'create_character',
    description: 'Create a new character in the library, from a text description (AI image) or from the image the user attached to their latest message. Returns the new character id.',
    input_schema: {
      type: 'object',
      properties: {
        description: { type: 'string', description: 'What the character looks like, in English. Leave empty when using the attached image.' },
        use_attached_image: { type: 'boolean', description: 'true to use the image the user attached instead of drawing one' },
        name: { type: 'string', description: 'Short name for the character' },
        view: { type: 'string', enum: ['side', 'iso'], description: 'side-scroller or isometric' },
      },
      required: ['name', 'view'],
    },
  },
  {
    name: 'animate_character',
    description: 'Add one animation to a character. Returns the animation name and frame count, or an error.',
    input_schema: {
      type: 'object',
      properties: {
        character_id: { type: 'string', description: 'Id from create_character or list_characters. Omit for the character open in the editor.' },
        preset: { type: 'string', enum: ['idle', 'walk', 'run', 'jump', 'attack', 'hurt', 'death', 'custom'] },
        custom_action: { type: 'string', description: 'English description of the action, only for preset "custom"' },
        direction: { type: 'string', description: 'side view: right, left, front, back. iso view: s, se, e, ne, n, nw, w, sw' },
        method: { type: 'string', enum: ['ai', 'quick'] },
      },
      required: ['preset', 'direction', 'method'],
    },
  },
  {
    name: 'create_asset',
    description: 'Draw a game asset (item, equipment, effect or prop) with AI and save it in the asset library.',
    input_schema: {
      type: 'object',
      properties: {
        description: { type: 'string', description: 'What to draw, in English' },
        folder: { type: 'string', enum: ['Equipment', 'Items', 'Effects', 'Props'] },
        name: { type: 'string' },
      },
      required: ['description', 'folder', 'name'],
    },
  },
  {
    name: 'list_characters',
    description: 'List the characters in the library with their ids, view and animation names.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'open_character',
    description: 'Open a character in the editor so the user can see it.',
    input_schema: { type: 'object', properties: { character_id: { type: 'string' } }, required: ['character_id'] },
  },
];

// messages: Anthropic.Beta.BetaMessageParam[] built by the browser (append-only).
// Returns { content, stop_reason, stop_details }.
export async function chatStep(messages) {
  const response = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    system: SYSTEM,
    tools: TOOLS,
    messages,
    output_config: { effort: 'low' }, // chat: fast replies; raise to 'medium' for harder planning
    cache_control: { type: 'ephemeral' }, // system + tools + history are a stable prefix
    // if a safety classifier declines, the API retries on a fallback model in the same call
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  });
  return { content: response.content, stop_reason: response.stop_reason, stop_details: response.stop_details ?? null };
}

// Turn SDK errors into a short message for the browser.
export function chatError(e) {
  if (e instanceof Anthropic.AuthenticationError)
    return [401, 'ยังไม่ได้ตั้งค่า Claude: รัน `ant auth login` หรือใส่ ANTHROPIC_API_KEY ใน .env แล้วเปิดเซิร์ฟเวอร์ใหม่'];
  if (e instanceof Anthropic.RateLimitError) return [429, 'Claude ถูกจำกัดความถี่ ลองใหม่อีกสักครู่'];
  if (e instanceof Anthropic.BadRequestError) return [400, 'คำขอไม่ถูกต้อง: ' + e.message];
  if (e instanceof Anthropic.APIError) return [502, `Claude API error ${e.status}: ${e.message}`];
  return [500, e.message];
}

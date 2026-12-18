// Animation presets, directions and prompts. Pure data: used by the browser app,
// the server's /api/sprite endpoint and the MCP server.

export const PRESETS = [
  { id: 'idle', label: 'ยืนเฉย (idle)', frames: 8, fps: 8, ping: false, loop: true,
    prompt: 'the character stands still breathing gently, subtle idle animation, loops seamlessly', sfx: '' },
  { id: 'walk', label: 'เดิน (walk)', frames: 8, fps: 10, ping: false, loop: true,
    prompt: 'the character walks in place with a natural walk cycle, legs and arms swinging, loops seamlessly', sfx: 'footsteps on grass, two steps' },
  { id: 'run', label: 'วิ่ง (run)', frames: 8, fps: 14, ping: false, loop: true,
    prompt: 'the character runs in place with a fast run cycle, leaning forward, loops seamlessly', sfx: 'fast running footsteps' },
  { id: 'jump', label: 'กระโดด (jump)', frames: 10, fps: 12, ping: false, loop: true,
    prompt: 'the character crouches, jumps straight up and lands back in the same spot', sfx: 'cartoon jump whoosh and landing thud' },
  { id: 'attack', label: 'โจมตี (attack)', frames: 8, fps: 14, ping: false, loop: true,
    prompt: 'the character performs a quick melee attack swing forward, then returns to the starting pose', sfx: 'sword swing whoosh' },
  { id: 'hurt', label: 'โดนตี (hurt)', frames: 6, fps: 12, ping: false, loop: false,
    prompt: 'the character gets hit, flinches backwards in pain, then recovers', sfx: 'impact hit and short grunt' },
  { id: 'death', label: 'ตาย (death)', frames: 10, fps: 10, ping: false, loop: false,
    prompt: 'the character collapses and falls to the ground, defeated, and stays down', sfx: 'body falling to the ground' },
  { id: 'custom', label: 'กำหนดเอง (พิมพ์บรรยาย)', frames: 10, fps: 10, ping: false, loop: true, prompt: '', sfx: '' },
];

// Side-scroller: 4 directions. Isometric: 8 compass directions (s = toward the camera).
// `mirror` = made by flipping the opposite direction (no extra AI cost).
// `ai` = needs the AI to turn the character; quick mode can't do it.
export const DIRECTIONS = {
  side: [
    { id: 'right', label: 'ขวา (ตามภาพ)', prompt: 'side view facing right' },
    { id: 'left', label: 'ซ้าย (กลับด้านภาพ)', prompt: 'side view facing right', mirror: true },
    { id: 'front', label: 'หน้า (หันหาจอ, ใช้ AI)', prompt: 'the character turns to face the camera, front view', ai: true },
    { id: 'back', label: 'หลัง (หันหลัง, ใช้ AI)', prompt: 'the character turns away from the camera, back view', ai: true },
  ],
  iso: [
    { id: 'se', label: 'ตะวันออกเฉียงใต้ ↘ (ตามภาพ)', prompt: 'isometric three-quarter top-down view, facing toward the bottom-right' },
    { id: 'sw', label: 'ตะวันตกเฉียงใต้ ↙ (กลับด้าน)', prompt: 'isometric three-quarter top-down view, facing toward the bottom-right', mirror: true },
    { id: 's', label: 'ใต้ ↓ (ใช้ AI)', prompt: 'isometric top-down view, the character faces straight toward the camera', ai: true },
    { id: 'e', label: 'ตะวันออก → (ใช้ AI)', prompt: 'isometric top-down view, the character faces right', ai: true },
    { id: 'w', label: 'ตะวันตก ← (กลับด้านของ →, ใช้ AI)', prompt: 'isometric top-down view, the character faces right', ai: true, mirror: true },
    { id: 'ne', label: 'ตะวันออกเฉียงเหนือ ↗ (ใช้ AI)', prompt: 'isometric top-down view, the character faces away toward the top-right, back mostly visible', ai: true },
    { id: 'nw', label: 'ตะวันตกเฉียงเหนือ ↖ (กลับด้านของ ↗, ใช้ AI)', prompt: 'isometric top-down view, the character faces away toward the top-right, back mostly visible', ai: true, mirror: true },
    { id: 'n', label: 'เหนือ ↑ (ใช้ AI)', prompt: 'isometric top-down view, the character faces straight away from the camera, back view', ai: true },
  ],
};

export const VIEWS = [
  { id: 'side', label: 'Side-scroller (มุมข้าง)' },
  { id: 'iso', label: 'Isometric (มุมเฉียงจากบน)' },
];

export const findPreset = (id) => PRESETS.find((p) => p.id === id) || PRESETS[0];
export const findDir = (view, id) => (DIRECTIONS[view] || DIRECTIONS.side).find((d) => d.id === id) || DIRECTIONS[view || 'side'][0];

// Saved movesets for batch mode (the user can make their own).
export const DEFAULT_MOVESETS = [
  { id: 'basic', name: 'ชุดพื้นฐาน', items: [['idle', 'right'], ['walk', 'right'], ['jump', 'right']] },
  { id: 'platformer', name: 'เกม platformer', items: [['idle', 'right'], ['walk', 'right'], ['run', 'right'], ['jump', 'right'], ['attack', 'right'], ['hurt', 'right'], ['death', 'right']] },
  { id: 'iso4', name: 'Isometric เดิน 4 ทิศ', items: [['walk', 'se'], ['walk', 'sw'], ['walk', 'ne'], ['walk', 'nw']] },
];

// Everything the video model needs to keep the result usable as a sprite.
export function videoPrompt(action, dir) {
  return `${action}. ${dir.prompt}. Full body always visible, the character stays in the same place (in-place animation), ` +
    'static locked camera, no zoom, no camera movement, flat solid pure green (#00FF00) background that never changes, ' +
    '2D game sprite animation.';
}

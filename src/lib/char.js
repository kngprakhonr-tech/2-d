// Building blocks for a character and its animations (used by every screen).
import { autoKey, keyFrame, cropKeyed } from './sprite.js';
import { newId } from './store.js';

export function makeHero(raw, label, key = autoKey([raw])) {
  return { raw, key, clean: cropKeyed(keyFrame(raw, key)), label };
}
export const makeAnim = (part) => ({
  id: newId(), off: new Set(), fps: 10, ping: false, loop: true, key: autoKey(part.frames), sfx: null, gen: null, ...part,
});

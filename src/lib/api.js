// Calls to our own backend (server/index.js). API keys never reach the browser.

async function call(path, body) {
  const r = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    let msg = r.status + '';
    try { msg = (await r.json()).error || msg; } catch { /* not JSON */ }
    throw new Error(msg);
  }
  return r;
}

// { ai, chat, server } — all false when there is no server (e.g. static hosting)
export async function health() {
  try {
    const r = await fetch('/api/health', { signal: AbortSignal.timeout(4000) });
    if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return { ai: false, chat: false, server: false };
    return { server: true, ...(await r.json()) };
  } catch {
    return { ai: false, chat: false, server: false };
  }
}

const json = async (r) => r.json();
export const genCharacter = async (prompt, view) => (await json(await call('character', { prompt, view }))).image;
export const genAsset = async (prompt) => (await json(await call('asset', { prompt }))).image;
export const removeBg = async (image) => (await json(await call('remove-bg', { image }))).image;
// tail: optional end frame (data URL) — same as the start frame makes a clean loop
export const animate = async (image, prompt, tail) => (await call('animate', { image, prompt, tail })).blob();
export const cutscene = async (opts) => (await call('cutscene', opts)).blob();
export const sfx = async (prompt, duration) => (await call('sfx', { prompt, duration })).blob();
export const chat = async (messages) => json(await call('chat', { messages }));

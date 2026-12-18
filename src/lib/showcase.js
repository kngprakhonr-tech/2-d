// A one-file showcase page for a character: every animation as a GIF, the sprite sheet,
// and the character art. Upload it anywhere (GitHub Pages, itch.io, Netlify Drop) to share.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// items: [{ name, gif: dataURL, fps, frames, sfx?: dataURL }]
export function showcaseHtml({ name, hero, sheet, items, cell }) {
  const cards = items.map((it) => `
  <figure>
    <img src="${it.gif}" alt="${esc(it.name)}" width="${cell * 2}" height="${cell * 2}">
    <figcaption><b>${esc(it.name)}</b><span>${it.frames} เฟรม · ${it.fps} fps</span></figcaption>
    ${it.sfx ? `<audio controls src="${it.sfx}"></audio>` : ''}
  </figure>`).join('');
  return `<!DOCTYPE html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(name)} — sprite showcase</title>
<style>
:root{color-scheme:dark}body{margin:0;background:#14161c;color:#eceef2;font:16px/1.5 system-ui,sans-serif}
header{display:flex;gap:24px;align-items:center;flex-wrap:wrap;padding:32px max(5vw,16px);background:#1f2430}
header img{width:160px;height:160px;object-fit:contain;image-rendering:pixelated;background:#2a3040;border-radius:16px}
h1{font-size:40px;margin:0;line-height:1.05}p{color:#a9b0bf;margin:6px 0 0}
main{padding:24px max(5vw,16px);max-width:1200px;margin:auto}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px}
figure{margin:0;background:#1f2430;border-radius:14px;padding:14px;text-align:center}
figure img{width:100%;height:auto;image-rendering:pixelated;background:repeating-conic-gradient(#262b36 0 25%,#2d3340 0 50%) 0 0/16px 16px;border-radius:10px}
figcaption{display:flex;justify-content:space-between;gap:8px;margin-top:8px;font-size:14px}figcaption span{color:#a9b0bf}
audio{width:100%;margin-top:8px}
h2{margin:32px 0 12px}.sheet{overflow:auto;background:#1f2430;border-radius:14px;padding:14px}
.sheet img{image-rendering:pixelated;max-width:none}
</style></head><body>
<header><img src="${hero}" alt=""><div><h1>${esc(name)}</h1><p>${items.length} ท่า · ช่องละ ${cell}px · ทำด้วย Sprite sheet maker</p></div></header>
<main><div class="grid">${cards}</div>
<h2>Sprite sheet</h2><div class="sheet"><img src="${sheet}" alt="sprite sheet"></div></main>
</body></html>`;
}

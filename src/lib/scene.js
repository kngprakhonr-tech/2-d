// Backdrops for the in-game preview. Drawn with canvas shapes (no image files).
// Each returns the y of the ground line where the character's feet go.

export const SCENES = [
  { id: 'meadow', label: 'ทุ่งหญ้ากลางวัน', view: 'side' },
  { id: 'night', label: 'ป่ากลางคืน', view: 'side' },
  { id: 'dungeon', label: 'ดันเจี้ยน', view: 'side' },
  { id: 'iso', label: 'พื้นกระเบื้อง isometric', view: 'iso' },
  { id: 'none', label: 'พื้นโปร่งใส', view: 'any' },
];

const hills = (g, w, h, y, amp, color, seed, scroll) => {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) {
    const u = (x + scroll) / w;
    g.lineTo(x, y - amp * (0.6 * Math.sin(u * 6.3 + seed) + 0.4 * Math.sin(u * 15.1 + seed * 2)));
  }
  g.lineTo(w, h);
  g.fill();
};

// scroll: how far the camera has moved (px), for parallax when the character walks
export function drawScene(g, w, h, id, scroll = 0) {
  const ground = Math.round(h * 0.78);
  if (id === 'none') { g.clearRect(0, 0, w, h); return ground; }
  if (id === 'iso') {
    g.fillStyle = '#20262e';
    g.fillRect(0, 0, w, h);
    const tw = 64, th = 32, cx = w / 2, cy = h * 0.62;
    for (let i = -8; i <= 8; i++)
      for (let j = -8; j <= 8; j++) {
        const x = cx + (i - j) * tw / 2, y = cy + (i + j) * th / 2;
        if (y < -th || y > h + th || x < -tw || x > w + tw) continue;
        g.fillStyle = (i + j) % 2 ? '#3f6e46' : '#477a4e';
        g.beginPath();
        g.moveTo(x, y - th / 2); g.lineTo(x + tw / 2, y); g.lineTo(x, y + th / 2); g.lineTo(x - tw / 2, y);
        g.fill();
      }
    return cy + 8;
  }
  if (id === 'dungeon') {
    g.fillStyle = '#2b2730';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < ground; y += 28)
      for (let x = -((scroll * 0.6) % 56) - (y / 28 % 2) * 28; x < w; x += 56) {
        g.fillStyle = (Math.floor(x / 56 + y) % 3) ? '#3a3540' : '#433d4a';
        g.fillRect(x + 2, y + 2, 52, 24);
      }
    for (const tx of [w * 0.25, w * 0.75]) {
      const x = tx - (scroll * 0.6) % w;
      const glow = g.createRadialGradient(x, ground * 0.45, 4, x, ground * 0.45, 90);
      glow.addColorStop(0, '#ffb44a88'); glow.addColorStop(1, '#ffb44a00');
      g.fillStyle = glow; g.fillRect(x - 90, ground * 0.45 - 90, 180, 180);
      g.fillStyle = '#ffcf6a'; g.fillRect(x - 3, ground * 0.45 - 10, 6, 12);
    }
    g.fillStyle = '#1b181f'; g.fillRect(0, ground, w, h - ground);
    g.fillStyle = '#4a4352'; g.fillRect(0, ground, w, 4);
    return ground;
  }
  const night = id === 'night';
  const sky = g.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, night ? '#0b1530' : '#6fc3ff');
  sky.addColorStop(1, night ? '#27406b' : '#d6f0ff');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = night ? '#f2f0d8' : '#fff4c2';
  g.beginPath(); g.arc(w * 0.8, h * 0.18, night ? 18 : 26, 0, 7); g.fill();
  if (night) for (let i = 0; i < 40; i++) g.fillRect((i * 97 + 13) % w, (i * 53) % (ground * 0.6), 2, 2);
  else for (let i = 0; i < 3; i++) {
    const x = ((i * 260 + 40 - scroll * 0.1) % (w + 160) + w + 160) % (w + 160) - 80, y = 40 + i * 22;
    g.fillStyle = '#ffffffcc';
    for (const [dx, r] of [[0, 18], [20, 24], [44, 16]]) { g.beginPath(); g.arc(x + dx, y, r, 0, 7); g.fill(); }
  }
  hills(g, w, h, ground - 70, 30, night ? '#1d3150' : '#9fd3a8', 1, scroll * 0.2);
  hills(g, w, h, ground - 30, 22, night ? '#16263f' : '#6dbb73', 4, scroll * 0.5);
  g.fillStyle = night ? '#132033' : '#58a653'; g.fillRect(0, ground, w, h - ground);
  g.fillStyle = night ? '#1e3049' : '#7cc96d'; g.fillRect(0, ground, w, 6);
  g.fillStyle = night ? '#0e1828' : '#3f8a3e';
  for (let x = -(scroll % 24); x < w; x += 24) g.fillRect(x, ground + 14 + (x * 7 % 9), 10, 3);
  return ground;
}

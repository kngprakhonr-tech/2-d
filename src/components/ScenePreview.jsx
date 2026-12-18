import React, { useEffect, useRef, useState } from 'react';
import { SCENES, drawScene } from '../lib/scene.js';
import { Panel } from './fields.jsx';

// The current animation playing inside a game-like scene. For walk/run the
// background scrolls (parallax) so it looks like the character is moving.
export default function ScenePreview({ group, cell, view }) {
  const ref = useRef(null);
  const [scene, setScene] = useState(view === 'iso' ? 'iso' : 'meadow');
  const [speed, setSpeed] = useState(1);
  const [zoom, setZoom] = useState(2);
  const [playing, setPlaying] = useState(true);

  useEffect(() => { setScene(view === 'iso' ? 'iso' : 'meadow'); }, [view]);

  useEffect(() => {
    const cv = ref.current;
    const W = 640, H = 300;
    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d');
    const cells = group?.cells || [];
    const anim = group?.anim;
    const n = cells.length;
    const seq = anim?.ping && n > 2 ? [...Array(n).keys(), ...[...Array(n - 2).keys()].map((x) => n - 2 - x)] : [...Array(n).keys()];
    const name = anim?.name || '';
    const moving = /walk|run/.test(name) ? (/run/.test(name) ? 3 : 1.3) : 0;
    const dirSign = /_left|_sw|_w|_nw/.test(name) ? -1 : 1;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf, t0 = performance.now(), paused = 0;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const t = playing ? Math.max(0, now - t0) : paused; // rAF time can be a bit before t0
      if (playing) paused = t;
      const scroll = reduce ? 0 : (t / 16) * moving * speed * dirSign;
      g.imageSmoothingEnabled = false;
      const ground = drawScene(g, W, H, scene, scroll);
      if (!n) return;
      let f = seq[Math.floor((t / 1000) * anim.fps * speed) % seq.length];
      if (!anim.loop) f = seq[Math.min(seq.length - 1, Math.floor((t / 1000) * anim.fps * speed) % (seq.length + 8))] ?? seq.at(-1);
      const s = cell * zoom;
      g.fillStyle = '#0003';
      g.beginPath(); g.ellipse(W / 2, ground, s * 0.25, s * 0.05, 0, 0, 7); g.fill();
      g.drawImage(cells[f].c, W / 2 - s / 2, ground - s, s, s);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [group, cell, scene, speed, zoom, playing]);

  return (
    <Panel id="scene" title="ในฉากเกม" summary={SCENES.find((x) => x.id === scene)?.label} className="card">
      <canvas ref={ref} className="scene" id="scene" />
      <div className="animrow">
        <label>
          <select aria-label="ฉาก" value={scene} onChange={(e) => setScene(e.target.value)} id="sceneSel">
            {SCENES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
        </label>
        <label>ความเร็ว
          <input type="range" min={0.25} max={2} step={0.25} value={speed} onChange={(e) => setSpeed(+e.target.value)} />
          <span className="v">{speed}×</span>
        </label>
        <label>ขนาด
          <input type="range" min={1} max={4} value={zoom} onChange={(e) => setZoom(+e.target.value)} />
          <span className="v">{zoom}×</span>
        </label>
        <button className="ico" onClick={() => setPlaying((x) => !x)} aria-label={playing ? 'หยุด' : 'เล่น'}>{playing ? '❚❚' : '▶'}</button>
      </div>
    </Panel>
  );
}

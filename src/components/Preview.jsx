import React, { useEffect, useRef } from 'react';
import { Panel } from './fields.jsx';

// Plays the cells as an animation on a canvas.
export default function Preview({ cells, fps, ping, cell, onFrame }) {
  const ref = useRef(null);

  useEffect(() => {
    const cv = ref.current;
    const g = cv.getContext('2d');
    cv.width = cv.height = cell;
    const n = cells.length;
    const seq = ping && n > 2
      ? [...Array(n).keys(), ...[...Array(n - 2).keys()].map((x) => n - 2 - x)]
      : [...Array(n).keys()];
    let raf, last = -1;
    const tick = (t) => {
      raf = requestAnimationFrame(tick);
      if (!n) { g.clearRect(0, 0, cell, cell); return; }
      const f = seq[Math.floor(t / (1000 / fps)) % seq.length];
      if (f === last) return;
      last = f;
      g.clearRect(0, 0, cell, cell);
      g.drawImage(cells[f].c, 0, 0);
      onFrame(cells[f].i);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cells, fps, ping, cell, onFrame]);

  return (
    <Panel id="preview" title="ตัวอย่าง" summary={`${cell}px · ${fps} fps`} className="card">
      <div className="chk pvbox"><canvas id="pv" ref={ref} /></div>
    </Panel>
  );
}

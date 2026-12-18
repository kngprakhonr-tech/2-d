import React, { useEffect, useRef } from 'react';
import { Panel } from './fields.jsx';

function Thumb({ k, cell, i, off, on, onToggle }) {
  const ref = useRef(null);
  useEffect(() => {
    const g = ref.current.getContext('2d');
    g.clearRect(0, 0, 84, 84);
    g.imageSmoothingEnabled = false;
    if (cell) g.drawImage(cell.c, 0, 0, 84, 84);
    else {
      const s = 84 / Math.max(k.c.width, k.c.height);
      g.drawImage(k.c, 0, 0, k.c.width * s, k.c.height * s);
    }
  }, [k, cell]);
  return (
    <button
      className={'fr' + (off ? ' off' : '') + (on ? ' on' : '')}
      title={off ? 'ใส่เฟรมนี้กลับ' : 'เอาเฟรมนี้ออก'}
      onClick={() => onToggle(i)}
    >
      <canvas ref={ref} width={84} height={84} />
      <i>{i + 1}</i>
    </button>
  );
}

export default function FrameStrip({ keyed, cells, off, current, onToggle, label }) {
  const byIndex = new Map(cells.map((c) => [c.i, c]));
  return (
    <Panel id="frames" title="เฟรม" summary={`ใช้ ${keyed.length - off.size}/${keyed.length}`} className="card">
      <p className="hint">แตะเฟรมเพื่อเอาออกหรือใส่กลับ · ที่มา: {label}</p>
      <div className="strip">
        {keyed.map((k, i) => (
          <Thumb key={i} k={k} cell={byIndex.get(i)} i={i} off={off.has(i)} on={current === i} onToggle={onToggle} />
        ))}
      </div>
    </Panel>
  );
}

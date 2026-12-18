import React, { forwardRef, useEffect, useRef, useState } from 'react';
import { Panel } from './fields.jsx';

// Draws the sprite sheet; the canvas ref is passed up for PNG export.
const SheetView = forwardRef(function SheetView({ lay, count, onDraw }, ref) {
  const wrap = useRef(null);
  const [zoom, setZoom] = useState(1);

  useEffect(() => { onDraw(ref.current, lay); }, [lay, onDraw, ref]);

  useEffect(() => {
    const fit = () => setZoom(Math.max(1, Math.floor(Math.min(640, wrap.current.clientWidth - 8) / (lay.w || 1))));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, [lay.w]);

  return (
    <Panel id="sheet" title="Sprite sheet" keep summary={`${lay.w}×${lay.h}px · ${count} เฟรม`} className="card">
      <p className="hint">hframes={lay.nc} · vframes={lay.nr} · ท่าละแถว</p>
      <div className="chk sheetWrap" ref={wrap}>
        <canvas ref={ref} className="sheet" style={{ width: lay.w * zoom }} />
      </div>
    </Panel>
  );
});
export default SheetView;

import React, { useEffect, useState } from 'react';

function SfxPlayer({ blob, onRemove }) {
  const [url, setUrl] = useState('');
  useEffect(() => { const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [blob]);
  return <span className="row"><audio controls src={url} /><button onClick={onRemove} aria-label="ลบเสียง">×</button></span>;
}

// List of animations in the sheet: pick one to edit, rename, timing, order, delete.
export default function AnimTabs({ anims, activeId, groups, onSelect, onPatch, onRemove, onMove, onRegen, onSfx, ai, busy }) {
  const a = anims.find((x) => x.id === activeId);
  return (
    <div className="card animbar">
      <div className="tabs" role="tablist" aria-label="ท่าทั้งหมดใน sheet">
        {anims.map((x) => {
          const n = groups.find((g) => g.anim.id === x.id)?.cells.length || 0;
          return (
            <button key={x.id} role="tab" aria-selected={x.id === activeId} className={x.id === activeId ? 'tab on' : 'tab'}
              onClick={() => onSelect(x.id)}>
              {x.name || 'ไม่มีชื่อ'} <small>{n}</small>
            </button>
          );
        })}
      </div>
      {a && (
        <div className="animrow">
          <label className="nm">ชื่อ <input type="text" id="animName" className="txt" value={a.name}
            onChange={(e) => onPatch(a.id, { name: e.target.value })} /></label>
          <label>fps <input type="range" id="animFps" min={1} max={30} value={a.fps}
            onChange={(e) => onPatch(a.id, { fps: +e.target.value })} /><span className="v">{a.fps}</span></label>
          <label>เล่นไป-กลับ <input type="checkbox" id="animPing" checked={a.ping} onChange={(e) => onPatch(a.id, { ping: e.target.checked })} /></label>
          <label>วนซ้ำ <input type="checkbox" id="animLoop" checked={a.loop} onChange={(e) => onPatch(a.id, { loop: e.target.checked })} /></label>
          <span className="row acts">
            <button id="regen" onClick={() => onRegen(a.id)} disabled={busy || !a.gen || (a.gen.method === 'ai' && !ai)}
              title={a.gen ? 'สร้างท่านี้ใหม่ด้วยการตั้งค่าเดิม' : 'ท่าที่นำเข้าจากไฟล์สร้างใหม่ไม่ได้'}>สร้างใหม่ (regenerate)</button>
            <button id="sfxBtn" onClick={() => onSfx(a.id)} disabled={busy || !ai}>{a.sfx ? 'สร้างเสียงใหม่' : 'สร้างเสียงประกอบ'}</button>
            <span className="grp">
              <button className="ico" onClick={() => onMove(a.id, -1)} aria-label="เลื่อนท่าขึ้น" title="เลื่อนขึ้น">↑</button>
              <button className="ico" onClick={() => onMove(a.id, 1)} aria-label="เลื่อนท่าลง" title="เลื่อนลง">↓</button>
              <button className="ico danger" onClick={() => confirm(`ลบท่า “${a.name}”?`) && onRemove(a.id)} aria-label="ลบท่านี้" title="ลบท่านี้">×</button>
            </span>
          </span>
          {a.sfx && <SfxPlayer blob={a.sfx} onRemove={() => onPatch(a.id, { sfx: null })} />}
        </div>
      )}
    </div>
  );
}

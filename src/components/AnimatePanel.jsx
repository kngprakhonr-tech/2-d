import React, { useRef, useState } from 'react';
import { PRESETS, DIRECTIONS, findPreset, findDir } from '../lib/presets.js';
import { fileToCanvas } from '../lib/sprite.js';
import { Num, CanvasView, Panel } from './fields.jsx';

function FramePick({ label, value, onChange, id }) {
  const f = useRef(null);
  return (
    <div className="fpick">
      <span>{label}</span>
      <button className="chk small" onClick={() => f.current.click()} aria-label={label + ': เลือกภาพ'} id={id}>
        {value ? <CanvasView src={value} size={64} /> : <i>+</i>}
      </button>
      {value && <button className="link" onClick={() => onChange(null)}>เอาออก</button>}
      <input ref={f} type="file" accept="image/*" hidden
        onChange={async (e) => { const x = e.target.files[0]; e.target.value = ''; if (x) onChange(await fileToCanvas(x)); }} />
    </div>
  );
}

export default function AnimatePanel({ ai, busy, s, set, view, onCreate, onImport }) {
  const [v, setV] = useState({ presetId: 'walk', dirId: null, custom: '', method: null, frames: 8, loopFrame: true, first: null, last: null });
  const file = useRef(null);
  const [over, setOver] = useState(false);
  const p = findPreset(v.presetId);
  const dir = findDir(view, v.dirId); // falls back to the view's first direction
  // null = not chosen yet: use AI when the server has it (its status arrives after mount)
  const method = ai ? v.method || 'ai' : 'quick';
  const needAi = v.presetId === 'custom' || dir.ai;
  const up = (patch) => setV((o) => ({ ...o, ...patch }));

  return (
    <Panel id="anim" step={2} title="สร้างท่าทาง" summary={`${p.label.split(' (')[0]} · ${dir.id}`}>
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onImport([...e.dataTransfer.files]); }}
    >
      <div className="chips" role="radiogroup" aria-label="ท่า">
        {PRESETS.map((x) => (
          <button key={x.id} role="radio" aria-checked={v.presetId === x.id} className={v.presetId === x.id ? 'chip on' : 'chip'}
            onClick={() => up({ presetId: x.id, frames: x.frames })}>{x.label.split(' (')[0]}</button>
        ))}
      </div>
      {v.presetId === 'custom' && (
        <textarea id="customPrompt" rows={2} value={v.custom} onChange={(e) => up({ custom: e.target.value })}
          placeholder="บรรยายท่าเป็นภาษาอังกฤษจะได้ผลดีที่สุด เช่น casts a fireball spell with both hands" />
      )}
      <label>ทิศทาง
        <select id="dir" value={dir.id} onChange={(e) => up({ dirId: e.target.value })}>
          {DIRECTIONS[view].map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </label>
      <div className="seg" role="radiogroup" aria-label="วิธีสร้าง">
        <button role="radio" aria-checked={method === 'ai'} className={method === 'ai' ? 'on' : ''} disabled={!ai} onClick={() => up({ method: 'ai' })}>
          AI <small>ขยับแขนขาจริง</small></button>
        <button role="radio" aria-checked={method === 'quick'} className={method === 'quick' ? 'on' : ''} onClick={() => up({ method: 'quick' })}>
          แบบเร็ว <small>ฟรี ไม่ใช้ AI</small></button>
      </div>
      <Num label="จำนวนเฟรม" k="frames" obj={v} set={up} min={2} max={32} id="animFrames" />
      {method === 'ai' && (
        <details className="sub">
          <summary>เฟรมแรก / เฟรมสุดท้าย</summary>
          <p className="hint">กำหนดท่าเริ่มและท่าจบเองได้ ถ้าไม่ใส่ จะเริ่มจากภาพตัวละคร</p>
          <div className="row">
            <FramePick label="เฟรมแรก" value={v.first} onChange={(first) => up({ first })} id="firstFrame" />
            <FramePick label="เฟรมสุดท้าย" value={v.last} onChange={(last) => up({ last })} id="lastFrame" />
          </div>
          <label>จบที่ท่าเดิม (วนลื่น)
            <input type="checkbox" id="loopFrame" checked={v.loopFrame && !v.last} disabled={!!v.last || !p.loop}
              onChange={(e) => up({ loopFrame: e.target.checked })} />
          </label>
        </details>
      )}
      <button className="pri full" disabled={busy || (needAi && method !== 'ai')}
        onClick={() => onCreate({ ...v, dirId: dir.id, method })}>
        สร้างท่า “{p.label.split(' (')[0]}”
      </button>
      {needAi && method !== 'ai' && <p className="hint">ท่านี้ต้องใช้ AI ให้รันเซิร์ฟเวอร์พร้อม FAL_KEY (ดู README)</p>}
      {method === 'quick' && !needAi && <p className="hint">แบบเร็วขยับทั้งภาพ (ย่อ ยืด เอียง เด้ง) แขนขาไม่ขยับ</p>}

      <div className={'drop' + (over ? ' on' : '')} role="button" tabIndex={0} onClick={() => file.current.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), file.current.click())}>
        <b>หรือนำเข้าท่าจากไฟล์</b><span>ลากวิดีโอ, GIF หรือภาพหลายภาพมาวาง หรือแตะเพื่อเลือก</span>
      </div>
      <input ref={file} type="file" accept="video/*,image/*" multiple hidden
        onChange={(e) => { onImport([...e.target.files]); e.target.value = ''; }} />
      <details className="sub">
        <summary>ตั้งค่าการดึงเฟรมจากวิดีโอ</summary>
        <Num label="จำนวนเฟรม" k="nFrames" obj={s} set={set} min={2} max={64} />
        <Num label="เริ่มวินาทีที่" k="tStart" obj={s} set={set} min={0} step={0.1} />
        <Num label="จบวินาทีที่ (0 = จนจบ)" k="tEnd" obj={s} set={set} min={0} step={0.1} />
      </details>
    </div>
    </Panel>
  );
}

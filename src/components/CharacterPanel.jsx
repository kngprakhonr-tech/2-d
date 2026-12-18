import React, { useRef, useState } from 'react';
import { KeyFields, CanvasView } from './fields.jsx';
import { VIEWS } from '../lib/presets.js';

export default function CharacterPanel({ char, ai, busy, onName, onView, onUpload, onGenerate, onAiRemove, onKey }) {
  const { hero } = char;
  const file = useRef(null);
  const [prompt, setPrompt] = useState('');
  return (
    <fieldset>
      <legend>1. ตัวละคร</legend>
      <label>ชื่อ <input type="text" id="charName" className="txt" value={char.name} onChange={(e) => onName(e.target.value)} /></label>
      <label>มุมมองเกม
        <select id="view" value={char.view} onChange={(e) => onView(e.target.value)}>
          {VIEWS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </label>
      <div className="hero">
        <div className="chk small"><CanvasView src={hero.raw} size={110} /></div>
        <div className="chk small"><CanvasView src={hero.clean} size={110} /></div>
      </div>
      <p className="hint">ซ้าย: ภาพต้นฉบับ · ขวา: หลังลบพื้นหลัง · {hero.label}</p>
      <div className="row">
        <button onClick={() => file.current.click()} disabled={busy}>อัปโหลดภาพตัวละคร</button>
        <button onClick={onAiRemove} disabled={!ai || busy} title={ai ? '' : 'ต้องเปิดเซิร์ฟเวอร์พร้อม FAL_KEY'}>ลบพื้นหลังด้วย AI</button>
      </div>
      <input ref={file} type="file" accept="image/*" hidden
        onChange={(e) => { e.target.files[0] && onUpload(e.target.files[0]); e.target.value = ''; }} />
      <details>
        <summary>ปรับการลบพื้นหลังเอง</summary>
        <KeyFields value={hero.key} onChange={onKey} idp="hero-" />
      </details>
      <label className="col" htmlFor="heroPrompt">หรือให้ AI วาดตัวละครจากข้อความ</label>
      <textarea id="heroPrompt" rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)}
        placeholder="เช่น อัศวินตัวเล็กใส่เกราะสีเงิน ถือดาบ สไตล์ pixel art" />
      <button className="full" onClick={() => onGenerate(prompt)} disabled={!ai || busy || !prompt.trim()}>สร้างตัวละครด้วย AI</button>
    </fieldset>
  );
}

import React, { useRef, useState } from 'react';
import { KeyFields, CanvasView, Panel } from './fields.jsx';
import { VIEWS } from '../lib/presets.js';

export default function CharacterPanel({ char, ai, busy, onName, onView, onUpload, onGenerate, onAiRemove, onKey }) {
  const { hero } = char;
  const file = useRef(null);
  const [prompt, setPrompt] = useState('');
  const [over, setOver] = useState(false);
  return (
    <Panel id="char" step={1} title="ตัวละคร" summary={`${char.name} · ${char.view === 'iso' ? 'Isometric' : 'Side'}`}>
      <input type="text" id="charName" className="txt name" value={char.name} onChange={(e) => onName(e.target.value)} aria-label="ชื่อตัวละคร" />
      <div className="seg" role="radiogroup" aria-label="มุมมองเกม">
        {VIEWS.map((x) => (
          <button key={x.id} role="radio" aria-checked={char.view === x.id} className={char.view === x.id ? 'on' : ''} onClick={() => onView(x.id)}>
            {x.id === 'iso' ? 'Isometric' : 'Side-scroller'}
          </button>
        ))}
      </div>
      <div className={'hero' + (over ? ' over' : '')}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); e.dataTransfer.files[0] && onUpload(e.dataTransfer.files[0]); }}>
        <figure><div className="chk small"><CanvasView src={hero.raw} size={160} /></div><figcaption>ต้นฉบับ</figcaption></figure>
        <figure><div className="chk small"><CanvasView src={hero.clean} size={160} /></div><figcaption>ตัดพื้นหลังแล้ว</figcaption></figure>
      </div>
      <p className="hint clip2" title={hero.label}>{hero.label}</p>
      <div className="row two">
        <button onClick={() => file.current.click()} disabled={busy}>อัปโหลดภาพ</button>
        <button onClick={onAiRemove} disabled={!ai || busy} title={ai ? '' : 'ต้องเปิดเซิร์ฟเวอร์พร้อม FAL_KEY'}>ลบพื้นหลังด้วย AI</button>
      </div>
      <input ref={file} type="file" accept="image/*" hidden
        onChange={(e) => { e.target.files[0] && onUpload(e.target.files[0]); e.target.value = ''; }} />
      <details className="sub">
        <summary>ให้ AI วาดตัวละครใหม่</summary>
        <textarea id="heroPrompt" rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)}
          placeholder="เช่น อัศวินตัวเล็กใส่เกราะสีเงิน ถือดาบ สไตล์ pixel art" />
        <button className="full" onClick={() => onGenerate(prompt)} disabled={!ai || busy || !prompt.trim()}>วาดด้วย AI</button>
        {!ai && <p className="hint">ต้องรันเซิร์ฟเวอร์พร้อม FAL_KEY</p>}
      </details>
      <details className="sub">
        <summary>ปรับการตัดพื้นหลังเอง</summary>
        <KeyFields value={hero.key} onChange={onKey} idp="hero-" />
      </details>
    </Panel>
  );
}

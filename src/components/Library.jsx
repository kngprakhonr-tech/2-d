import React, { useRef, useState } from 'react';
import { fileToCanvas } from '../lib/sprite.js';

// Saved characters: search, open, new (from an image or blank), delete.
export default function Library({ index, char, openChar, newChar, removeChar, task, quiet, libOpen, setLibOpen }) {
  const [q, setQ] = useState('');
  const file = useRef(null);
  const list = index.filter((c) => (c.name + ' ' + c.anims.join(' ')).toLowerCase().includes(q.toLowerCase()));

  const fromFile = (f) => quiet(task('กำลังเปิดภาพ…', async () => {
    const name = f.name.replace(/\.[^.]+$/, '');
    await newChar(await fileToCanvas(f), name, 'side', 'อัปโหลด: ' + f.name);
  }));

  return (
    <aside className={'library' + (libOpen ? '' : ' mini')} aria-label="คลังตัวละคร">
      <div className="libhead">
        {libOpen && <h2>ตัวละคร <small>{index.length}</small></h2>}
        <button className="ico" onClick={() => setLibOpen(!libOpen)} aria-expanded={libOpen}
          aria-label={libOpen ? 'ย่อคลังตัวละคร' : 'ขยายคลังตัวละคร'} title={libOpen ? 'ย่อ' : 'ขยาย'}>{libOpen ? '«' : '»'}</button>
      </div>
      {!libOpen && <button className="ico pri" onClick={() => file.current.click()} aria-label="ตัวละครใหม่จากภาพ" title="ตัวละครใหม่จากภาพ">+</button>}
      {libOpen && <>
      <input type="search" className="txt wide" placeholder="ค้นหาชื่อหรือท่า" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหาตัวละคร" />
      <div className="row">
        <button className="pri" onClick={() => file.current.click()}>+ ใหม่จากภาพ</button>
        <button onClick={() => quiet(task('', () => newChar(null, 'ตัวละครใหม่')))}>+ ว่าง</button>
      </div>
      </>}
      <input ref={file} type="file" accept="image/*" hidden
        onChange={(e) => { e.target.files[0] && fromFile(e.target.files[0]); e.target.value = ''; }} />
      <ul className="chars">
        {list.map((c) => (
          <li key={c.id} className={c.id === char?.id ? 'on' : ''}>
            <button className="charbtn" title={c.name} onClick={() => quiet(task('กำลังเปิด…', () => openChar(c.id)))} aria-current={c.id === char?.id}>
              <img src={c.thumb} alt="" width={48} height={48} />
              <span><b>{c.id === char?.id ? char.name : c.name}</b>
                <small>{c.view === 'iso' ? 'Isometric' : 'Side'} · {c.anims.length} ท่า</small></span>
            </button>
            {libOpen && <button className="x" aria-label={'ลบ ' + c.name}
              onClick={() => confirm(`ลบ “${c.name}” และท่าทั้งหมดของตัวนี้?`) && quiet(task('', () => removeChar(c.id)))}>×</button>}
          </li>
        ))}
        {!list.length && <li className="hint">ไม่พบตัวละคร</li>}
      </ul>
      {libOpen && <p className="hint">บันทึกในเบราว์เซอร์นี้อัตโนมัติ ไม่ได้ส่งขึ้นเซิร์ฟเวอร์</p>}
    </aside>
  );
}

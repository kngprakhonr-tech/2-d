import React, { useEffect, useRef, useState } from 'react';
import { Panel } from './fields.jsx';
import * as store from '../lib/store.js';
import * as api from '../lib/api.js';
import { fileToCanvas, toDataUrl, saveFile } from '../lib/sprite.js';
import { CanvasView } from './fields.jsx';

function Clip({ c, onDelete }) {
  const [url, setUrl] = useState('');
  useEffect(() => { const u = URL.createObjectURL(c.video); setUrl(u); return () => URL.revokeObjectURL(u); }, [c.video]);
  return (
    <figure className="clip">
      <video src={url} controls playsInline />
      <figcaption>{c.prompt}<small>{new Date(c.created).toLocaleString()} · {c.audio ? 'มีเสียง' : 'ไม่มีเสียง'}</small></figcaption>
      <div className="row">
        <button onClick={() => saveFile(`cutscene-${c.id}.mp4`, c.video)}>ดาวน์โหลด mp4</button>
        <button onClick={onDelete}>ลบ</button>
      </div>
    </figure>
  );
}

// Short story videos (intro, boss appears, ending), optionally from the current
// character's picture and with generated sound.
export default function CutsceneView({ health, task, quiet, char }) {
  const [list, setList] = useState([]);
  const [v, setV] = useState({ prompt: '', ref: 'char', audio: true, audioPrompt: '', duration: 5 });
  const [img, setImg] = useState(null);
  const file = useRef(null);
  useEffect(() => { store.listCutscenes().then(setList); }, []);
  const up = (p) => setV((o) => ({ ...o, ...p }));
  const refImg = v.ref === 'char' ? char.hero.clean : v.ref === 'file' ? img : null;

  const make = () => quiet(task('AI กำลังสร้างคัตซีน (อาจใช้ 2–6 นาที)…', async () => {
    const video = await api.cutscene({
      prompt: v.prompt, image: refImg ? toDataUrl(refImg) : undefined,
      audio: v.audio, audioPrompt: v.audioPrompt, duration: v.duration,
    });
    setList(await store.saveCutscene({ id: store.newId(), prompt: v.prompt, created: Date.now(), audio: v.audio, video }));
  }));

  return (
    <main className="editor">
      <aside>
        <Panel id="cnew" title="คัตซีนใหม่">
          <textarea id="cutPrompt" rows={4} value={v.prompt} onChange={(e) => up({ prompt: e.target.value })}
            placeholder="เล่าฉาก เช่น The knight walks into a dark castle hall, torches flicker, a giant dragon wakes up" />
          <label>ภาพอ้างอิง
            <select value={v.ref} onChange={(e) => up({ ref: e.target.value })} id="cutRef">
              <option value="char">ตัวละครที่เปิดอยู่ ({char.name})</option>
              <option value="file">อัปโหลดภาพ</option>
              <option value="none">ไม่ใช้ภาพ (จากข้อความล้วน)</option>
            </select>
          </label>
          {v.ref === 'file' && (
            <button className="full" onClick={() => file.current.click()}>{img ? 'เปลี่ยนภาพ' : 'เลือกภาพ'}</button>
          )}
          <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) setImg(await fileToCanvas(f)); }} />
          {refImg && <div className="chk small" style={{ maxWidth: 120 }}><CanvasView src={refImg} size={110} /></div>}
          <label>ความยาว
            <select value={v.duration} onChange={(e) => up({ duration: +e.target.value })}>
              <option value={5}>5 วินาที</option><option value={10}>10 วินาที</option>
            </select>
          </label>
          <label>ใส่เสียงประกอบ <input type="checkbox" id="cutAudio" checked={v.audio} onChange={(e) => up({ audio: e.target.checked })} /></label>
          {v.audio && <textarea rows={2} value={v.audioPrompt} onChange={(e) => up({ audioPrompt: e.target.value })}
            placeholder="เสียงที่อยากได้ (ไม่ใส่ = ให้ AI เดาจากภาพ) เช่น ominous drums, dragon roar" />}
          <button className="pri full" id="makeCut" onClick={make} disabled={!health.ai || !v.prompt.trim()}>สร้างคัตซีน</button>
          {!health.ai && <p className="hint">คัตซีนต้องรันเซิร์ฟเวอร์พร้อม FAL_KEY</p>}
          <p className="hint">ใช้โมเดลวิดีโอ (Kling) + MMAudio สำหรับเสียง ราคาประมาณ $0.3–1 ต่อคลิป ขึ้นกับความยาว</p>
        </Panel>
      </aside>
      <section>
        <div className="card">
          <h2>คัตซีนที่สร้างไว้ <small>{list.length}</small></h2>
          <div className="clips">
            {list.map((c) => <Clip key={c.id} c={c} onDelete={async () => setList(await store.deleteCutscene(c.id))} />)}
            {!list.length && <p className="hint">ยังไม่มีคัตซีน</p>}
          </div>
        </div>
      </section>
    </main>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import { Panel } from './fields.jsx';
import * as store from '../lib/store.js';
import { PRESETS, DIRECTIONS, findPreset, findDir } from '../lib/presets.js';
import { generateAnim } from '../lib/generate.js';
import { makeAnim } from '../lib/char.js';

// Batch mode: many characters × a saved moveset, run as one queue.
export default function BatchView({ index, health, withChar, setBusy }) {
  const [picked, setPicked] = useState(() => new Set(index[0] ? [index[0].id] : []));
  const [movesets, setMovesets] = useState([]);
  const [msId, setMsId] = useState('basic');
  const [method, setMethod] = useState(health.ai ? 'ai' : 'quick');
  const [replace, setReplace] = useState(true);
  const [jobs, setJobs] = useState([]);
  const [running, setRunning] = useState(false);
  const stop = useRef(false);
  const [draft, setDraft] = useState({ name: '', items: [], preset: 'idle', dir: 'right' });

  useEffect(() => { store.listMovesets().then(setMovesets); }, []);
  useEffect(() => { if (!health.ai) setMethod('quick'); }, [health.ai]);
  const ms = movesets.find((m) => m.id === msId) || movesets[0];

  const toggle = (id) => setPicked((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const patchJob = (i, p) => setJobs((js) => js.map((j, k) => (k === i ? { ...j, ...p } : j)));

  async function run() {
    const chars = index.filter((c) => picked.has(c.id));
    const list = chars.flatMap((c) => ms.items.map(([preset, dir]) => ({ char: c.id, cname: c.name, view: c.view, preset, dir, state: 'wait', note: '' })));
    setJobs(list);
    setRunning(true);
    stop.current = false;
    for (let i = 0; i < list.length; i++) {
      if (stop.current) { patchJob(i, { state: 'skip', note: 'หยุดแล้ว' }); continue; }
      const j = list[i];
      const dir = findDir(j.view, j.dir);
      if (method === 'quick' && (dir.ai || j.preset === 'custom')) { patchJob(i, { state: 'skip', note: 'ทิศนี้ต้องใช้ AI' }); continue; }
      patchJob(i, { state: 'run' });
      setBusy(`Batch ${i + 1}/${list.length}: ${j.cname} · ${j.preset} ${dir.id}`);
      try {
        await withChar(j.char, async (c) => {
          const part = await generateAnim(c.hero, c.view, { presetId: j.preset, dirId: dir.id, custom: '', method, frames: findPreset(j.preset).frames, loopFrame: true }, (m) => setBusy(`Batch ${i + 1}/${list.length}: ${m}`));
          const old = replace ? c.anims.find((a) => a.name === part.name) : null;
          const anims = old ? c.anims.map((a) => (a === old ? { ...makeAnim(part), id: a.id, sfx: a.sfx } : a)) : [...c.anims, makeAnim(part)];
          return { ...c, anims };
        });
        patchJob(i, { state: 'done' });
      } catch (e) {
        patchJob(i, { state: 'fail', note: e.message });
      }
    }
    setBusy('');
    setRunning(false);
  }

  const saveDraft = async () => {
    if (!draft.name.trim() || !draft.items.length) return;
    const next = [...movesets, { id: store.newId(), name: draft.name.trim(), items: draft.items }];
    setMovesets(next);
    await store.saveMovesets(next);
    setMsId(next.at(-1).id);
    setDraft({ ...draft, name: '', items: [] });
  };
  const removeMs = async (id) => {
    const next = movesets.filter((m) => m.id !== id);
    setMovesets(next);
    await store.saveMovesets(next);
    setMsId(next[0]?.id);
  };
  const ICON = { wait: '·', run: '…', done: '✓', fail: '✕', skip: '–' };
  const done = jobs.filter((j) => j.state !== 'wait' && j.state !== 'run').length;

  return (
    <main className="editor">
      <aside>
        <Panel id="bchars" step={1} title="เลือกตัวละคร" summary={`${picked.size} ตัว`}>
          <p className="hint">เลือกได้หลายตัวจากคลัง</p>
          <ul className="picks">
            {index.map((c) => (
              <li key={c.id}><label><span><img src={c.thumb} alt="" width={32} height={32} /> {c.name}</span>
                <input type="checkbox" checked={picked.has(c.id)} onChange={() => toggle(c.id)} /></label></li>
            ))}
          </ul>
        </Panel>
        <Panel id="bms" step={2} title="ชุดท่า (moveset)" summary={ms?.name}>
          <label>ชุด
            <select value={ms?.id || ''} onChange={(e) => setMsId(e.target.value)} id="moveset">
              {movesets.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.items.length})</option>)}
            </select>
          </label>
          {ms && <p className="hint">{ms.items.map(([p, d]) => `${p} ${d}`).join(' · ')}</p>}
          {ms && !['basic', 'platformer', 'iso4'].includes(ms.id) && <button onClick={() => removeMs(ms.id)}>ลบชุดนี้</button>}
          <details className="sub">
            <summary>สร้างชุดท่าเอง</summary>
            <label>ชื่อชุด <input className="txt" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
            <div className="row">
              <select value={draft.preset} onChange={(e) => setDraft({ ...draft, preset: e.target.value })} aria-label="ท่า">
                {PRESETS.filter((p) => p.id !== 'custom').map((p) => <option key={p.id} value={p.id}>{p.id}</option>)}
              </select>
              <select value={draft.dir} onChange={(e) => setDraft({ ...draft, dir: e.target.value })} aria-label="ทิศ">
                {[...DIRECTIONS.side, ...DIRECTIONS.iso].map((d) => <option key={d.id} value={d.id}>{d.id}</option>)}
              </select>
              <button onClick={() => setDraft({ ...draft, items: [...draft.items, [draft.preset, draft.dir]] })}>เพิ่ม</button>
            </div>
            <p className="hint">{draft.items.map(([p, d]) => `${p} ${d}`).join(' · ') || 'ยังไม่มีท่า'}</p>
            <button onClick={saveDraft} disabled={!draft.name.trim() || !draft.items.length}>บันทึกชุดท่า</button>
          </details>
        </Panel>
        <Panel id="brun" step={3} title="เริ่มสร้าง">
          <label>วิธีสร้าง
            <select value={method} onChange={(e) => setMethod(e.target.value)} id="batchMethod">
              <option value="ai" disabled={!health.ai}>AI</option>
              <option value="quick">แบบเร็ว (ไม่ใช้ AI)</option>
            </select>
          </label>
          <label>แทนท่าชื่อเดิม <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /></label>
          {!running
            ? <button className="pri full" id="runBatch" disabled={!picked.size || !ms} onClick={run}>สร้าง {picked.size * (ms?.items.length || 0)} ท่า</button>
            : <button className="full" onClick={() => { stop.current = true; }}>หยุดหลังท่านี้</button>}
          {method === 'ai' && <p className="hint">โหมด AI ใช้ราว 1–5 นาทีและเสียเครดิตต่อท่า ทำทีละท่าตามลำดับ</p>}
        </Panel>
      </aside>
      <section>
        <div className="card">
          <h2>คิวงาน <small>{jobs.length ? `${done}/${jobs.length}` : 'ยังไม่เริ่ม'}</small></h2>
          {jobs.length > 0 && <progress max={jobs.length} value={done} />}
          {!jobs.length && <p className="hint">เลือกตัวละครและชุดท่าทางซ้าย แล้วกด “สร้าง” งานจะเรียงคิวและแสดงความคืบหน้าที่นี่</p>}
          <ol className="jobs">
            {jobs.map((j, i) => (
              <li key={i} className={j.state}><span aria-hidden>{ICON[j.state]}</span> {j.cname} · {j.preset} {j.dir}
                {j.note && <small> — {j.note}</small>}</li>
            ))}
          </ol>
        </div>
      </section>
    </main>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as store from '../lib/store.js';
import * as api from '../lib/api.js';
import { fromDataUrl, toDataUrl, autoKey, keyFrame, cropKeyed, saveFile } from '../lib/sprite.js';

// Item / equipment / effect / prop library, in folders. Images are kept as PNG blobs.
function useUrl(blob) {
  const [u, setU] = useState('');
  useEffect(() => { if (!blob) return; const x = URL.createObjectURL(blob); setU(x); return () => URL.revokeObjectURL(x); }, [blob]);
  return u;
}
function Tile({ a, onOpen, on }) {
  const url = useUrl(a.image);
  return (
    <button className={'asset' + (on ? ' on' : '')} onClick={onOpen} aria-pressed={on}>
      <span className="chk">{url && <img src={url} alt="" />}</span>
      <b>{a.name}</b>
    </button>
  );
}

const ALL = '*';
const cutout = async (canvas) => store.canvasBlob(cropKeyed(keyFrame(canvas, autoKey([canvas]))));

export default function AssetsView({ health, task, quiet }) {
  const [list, setList] = useState([]);
  const [folders, setFolders] = useState(store.DEFAULT_FOLDERS);
  const [folder, setFolder] = useState(ALL);
  const [sel, setSel] = useState(null);
  const [prompt, setPrompt] = useState('');
  const [q, setQ] = useState('');
  const file = useRef(null);
  const selUrl = useUrl(list.find((a) => a.id === sel)?.image);

  useEffect(() => { store.listAssets().then(setList); store.listFolders().then(setFolders); }, []);
  const target = folder === ALL ? folders[0] : folder;
  const shown = useMemo(() => list.filter((a) => (folder === ALL || a.folder === folder) && a.name.toLowerCase().includes(q.toLowerCase())), [list, folder, q]);
  const cur = list.find((a) => a.id === sel);

  const add = async (name, blob) => {
    const a = { id: store.newId(), name, folder: target, created: Date.now(), image: blob };
    setList(await store.saveAsset(a));
    setSel(a.id);
  };
  const gen = () => quiet(task('AI กำลังวาด asset…', async () => {
    const c = await fromDataUrl(await api.genAsset(prompt));
    await add(prompt.slice(0, 40), await cutout(c));
  }));
  const upload = (files) => quiet(task('กำลังเพิ่มไฟล์…', async () => {
    for (const f of files) await add(f.name.replace(/\.[^.]+$/, ''), f);
  }));
  const update = async (patch) => setList(await store.saveAsset({ ...cur, ...patch }));
  const aiRemove = () => quiet(task('AI กำลังลบพื้นหลัง…', async () => {
    const c = await store.blobCanvas(cur.image);
    const out = await fromDataUrl(await api.removeBg(toDataUrl(c)));
    await update({ image: await store.canvasBlob(out) });
  }));
  const newFolder = async () => {
    const n = prompt_('ชื่อโฟลเดอร์ใหม่');
    if (!n || folders.includes(n)) return;
    const next = [...folders, n];
    setFolders(next);
    await store.saveFolders(next);
    setFolder(n);
  };

  return (
    <main className="assets">
      <aside>
        <fieldset>
          <legend>โฟลเดอร์</legend>
          <div className="folders" role="tablist">
            {[[ALL, 'ทั้งหมด'], ...folders.map((f) => [f, f])].map(([id, label]) => (
              <button key={id} role="tab" aria-selected={folder === id} className={folder === id ? 'tab on' : 'tab'} onClick={() => setFolder(id)}>
                {label} <small>{id === ALL ? list.length : list.filter((a) => a.folder === id).length}</small>
              </button>
            ))}
            <button className="tab" onClick={newFolder}>+ โฟลเดอร์ใหม่</button>
          </div>
        </fieldset>
        <fieldset>
          <legend>เพิ่ม asset ลงโฟลเดอร์ “{target}”</legend>
          <textarea id="assetPrompt" rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)}
            placeholder="เช่น ดาบไฟลุก, ยาฟื้นพลังขวดแดง, กล่องสมบัติไม้" />
          <button className="pri full" onClick={gen} disabled={!health.ai || !prompt.trim()}>วาดด้วย AI</button>
          {!health.ai && <p className="hint">การวาดด้วย AI ต้องรันเซิร์ฟเวอร์พร้อม FAL_KEY</p>}
          <button className="full" onClick={() => file.current.click()}>อัปโหลดภาพ</button>
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={(e) => { upload([...e.target.files]); e.target.value = ''; }} />
        </fieldset>
      </aside>
      <section>
        <div className="card">
          <h2>Assets <small>{shown.length} ชิ้น</small></h2>
          <input type="search" className="txt wide" placeholder="ค้นหา" value={q} onChange={(e) => setQ(e.target.value)} aria-label="ค้นหา asset" />
          <div className="grid">
            {shown.map((a) => <Tile key={a.id} a={a} on={a.id === sel} onOpen={() => setSel(a.id)} />)}
            {!shown.length && <p className="hint">ยังไม่มี asset ในโฟลเดอร์นี้</p>}
          </div>
        </div>
        {cur && (
          <div className="card">
            <h2>{cur.name}</h2>
            <div className="detail">
              <div className="chk big">{selUrl && <img src={selUrl} alt={cur.name} />}</div>
              <div>
                <label>ชื่อ <input className="txt" value={cur.name} onChange={(e) => update({ name: e.target.value })} /></label>
                <label>โฟลเดอร์
                  <select value={cur.folder} onChange={(e) => update({ folder: e.target.value })}>
                    {folders.map((f) => <option key={f}>{f}</option>)}
                  </select>
                </label>
                <div className="row">
                  <button onClick={() => saveFile(cur.name.replace(/[^\w-]+/g, '_') + '.png', cur.image)}>ดาวน์โหลด PNG</button>
                  <button onClick={aiRemove} disabled={!health.ai}>ลบพื้นหลังด้วย AI</button>
                  <button onClick={async () => { setList(await store.deleteAsset(cur.id)); setSel(null); }}>ลบ</button>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}

// window.prompt, renamed so it doesn't clash with the text field state
const prompt_ = (m) => window.prompt(m)?.trim();

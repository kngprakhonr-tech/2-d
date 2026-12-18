import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sampleFrames } from './lib/sprite.js';
import { makeHero, makeAnim } from './lib/char.js';
import { quickMotion } from './lib/motion.js';
import { findPreset } from './lib/presets.js';
import * as store from './lib/store.js';
import * as api from './lib/api.js';
import Library from './components/Library.jsx';
import Editor from './components/Editor.jsx';
import AssetsView from './components/AssetsView.jsx';
import BatchView from './components/BatchView.jsx';
import CutsceneView from './components/CutsceneView.jsx';
import ChatView from './components/ChatView.jsx';
import { usePersist } from './components/fields.jsx';

const DEFAULTS = {
  nFrames: 12, tStart: 0, tEnd: 0,
  cell: 64, pad: 4, px: 1, cols: 0, outline: false,
  ncol: 0, sheetName: 'spritesheet', gifScale: 2,
};
function loadSettings() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('spm2') || '{}') }; }
  catch { return DEFAULTS; }
}

const NO_KEY = { mode: 'none', col: '#00ff00', tol: 70, soft: 20 };

// First visit: an example character so every screen has something to show
function sampleChar() {
  const walk = sampleFrames();
  const hero = makeHero(walk[2], 'ตัวอย่าง (ภาพเดียวจากท่าเดิน)');
  const quick = (id) => {
    const p = findPreset(id);
    return makeAnim({ name: id, frames: quickMotion(hero.clean, id, p.frames), label: `แบบเร็ว: ${p.label}`, fps: p.fps, loop: p.loop, key: NO_KEY,
      gen: { presetId: id, dirId: 'right', custom: '', method: 'quick', frames: p.frames, loopFrame: false, view: 'side' } });
  };
  return {
    id: store.newId(), name: 'ตัวอย่าง', view: 'side', hero,
    anims: [makeAnim({ name: 'walk', frames: walk, label: 'ตัวอย่าง: วาดเฟรมเดินไว้ 8 เฟรม' }), quick('idle'), quick('jump')],
  };
}

const TABS = [
  ['editor', 'ตัวละคร'], ['assets', 'Assets'], ['batch', 'Batch'], ['cutscene', 'คัตซีน'], ['chat', 'ผู้ช่วยแชท'],
];

export default function App() {
  const [s, setS] = useState(loadSettings);
  const [tab, setTab] = useState(() => (/^#(\w+)$/.exec(location.hash)?.[1] in Object.fromEntries(TABS) ? location.hash.slice(1) : 'editor'));
  const [health, setHealth] = useState({ ai: false, chat: false, server: false, checking: true });
  const [index, setIndex] = useState([]);
  const [char, setChar] = useState(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const [libOpen, setLibOpen] = usePersist('lib', window.innerWidth > 1000);
  const charRef = useRef(null);
  charRef.current = char;

  const set = (patch) => setS((o) => ({ ...o, ...patch }));
  useEffect(() => { try { localStorage.setItem('spm2', JSON.stringify(s)); } catch { /* no storage */ } }, [s]);
  useEffect(() => { api.health().then(setHealth); }, []);
  useEffect(() => { history.replaceState(null, '', '#' + tab); }, [tab]);

  // ----- library -----
  useEffect(() => {
    (async () => {
      let list = await store.listChars().catch(() => []);
      if (!list.length) {
        const c = sampleChar();
        list = await store.saveChar(c).catch(() => []);
        setChar(c);
      } else setChar(await store.loadChar(list[0].id, makeHero));
      setIndex(list);
    })();
  }, []);

  // autosave the open character shortly after each change
  useEffect(() => {
    if (!char) return;
    const t = setTimeout(() => store.saveChar(char).then(setIndex).catch((e) => setMsg('บันทึกไม่สำเร็จ: ' + e.message)), 600);
    return () => clearTimeout(t);
  }, [char]);

  async function task(label, fn) {
    setBusy(label);
    setMsg('');
    try { return await fn(); }
    catch (e) { setMsg('ไม่สำเร็จ: ' + e.message); throw e; }
    finally { setBusy(''); }
  }
  const quiet = (p) => p.catch(() => {});

  const openChar = async (id, { stay } = {}) => {
    if (charRef.current) await store.saveChar(charRef.current);
    const c = await store.loadChar(id, makeHero);
    if (c) setChar(c);
    if (!stay) setTab('editor');
    return c;
  };
  const newChar = async (raw, name, view = 'side', label = 'ภาพที่อัปโหลด') => {
    if (charRef.current) await store.saveChar(charRef.current);
    const c = { id: store.newId(), name: name || 'ตัวละครใหม่', view, hero: makeHero(raw || sampleFrames()[0], raw ? label : 'ตัวอย่าง'), anims: [] };
    setIndex(await store.saveChar(c));
    setChar(c);
    return c;
  };
  const removeChar = async (id) => {
    const list = await store.deleteChar(id);
    setIndex(list);
    if (charRef.current?.id === id) {
      if (list.length) setChar(await store.loadChar(list[0].id, makeHero));
      else await newChar();
    }
  };

  // Change any character, open or not. fn(char) returns the new character.
  const withChar = useCallback(async (id, fn) => {
    const cur = charRef.current;
    if (!id || cur?.id === id) {
      const next = await fn(cur);
      setChar(next);
      setIndex(await store.saveChar(next)); // save now so the library list is current
      return next;
    }
    const c = await store.loadChar(id, makeHero);
    if (!c) throw new Error('ไม่พบตัวละคร ' + id);
    const next = await fn(c);
    setIndex(await store.saveChar(next));
    return next;
  }, []);

  const ctx = { libOpen, setLibOpen, s, set, health, task, quiet, busy, msg, setMsg, setBusy, index, char, setChar, openChar, newChar, removeChar, withChar, setTab };

  return (
    <>
      <header>
        <div className="bar">
          <h1>Sprite sheet maker</h1>
          <nav className="scroll" role="tablist">
            {TABS.map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'tab on' : 'tab'} onClick={() => setTab(id)}>{label}</button>
            ))}
          </nav>
          <span className={'ai ' + (health.ai ? 'yes' : 'no')}>
            {health.checking ? 'กำลังตรวจ…' : health.ai ? 'AI พร้อม' : health.server ? 'AI ปิด: ไม่มี FAL_KEY' : 'AI ปิด: ไม่มีเซิร์ฟเวอร์'}
          </span>
        </div>
      </header>
      <div className="toast" role="status" aria-live="polite">
        {(busy || msg) && <p className={busy ? 'busy' : 'err'}>{busy && <i className="spin" aria-hidden />}{busy || msg}
          {!busy && <button className="x" onClick={() => setMsg('')} aria-label="ปิด">×</button>}</p>}
      </div>
      {char ? (
        <div className={tab === 'editor' || tab === 'batch' ? 'layout lib' + (libOpen ? '' : ' mini') : 'layout'}>
          {(tab === 'editor' || tab === 'batch') && <Library {...ctx} />}
          {tab === 'editor' && <Editor {...ctx} key={char.id} />}
          {tab === 'assets' && <AssetsView {...ctx} />}
          {tab === 'batch' && <BatchView {...ctx} />}
          {tab === 'cutscene' && <CutsceneView {...ctx} />}
          {tab === 'chat' && <ChatView {...ctx} />}
        </div>
      ) : <p className="status top">กำลังเปิดคลังตัวละคร…</p>}
    </>
  );
}

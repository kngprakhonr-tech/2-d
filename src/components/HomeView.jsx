import React, { useEffect, useState } from 'react';
import * as store from '../lib/store.js';
import { CanvasView } from './fields.jsx';
import Icon from './Icon.jsx';

// Pastel colours for animations on the timeline (cycled).
export const SWATCH = ['#7cc59a', '#9aa7f0', '#f4a259', '#e889a8', '#6fc6d8', '#c3a6f2', '#e6c75a', '#8fb3a6'];

const ago = (t) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'เมื่อสักครู่';
  if (m < 60) return `${m} นาทีที่แล้ว`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ชั่วโมงที่แล้ว`;
  return `${Math.round(h / 24)} วันที่แล้ว`;
};
const greet = () => {
  const h = new Date().getHours();
  return h < 12 ? 'สวัสดีตอนเช้า' : h < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น';
};

function Stat({ tone, title, value, unit, foot, onOpen, children }) {
  return (
    <button className={'stat ' + tone} onClick={onOpen}>
      <span className="st">{title}<Icon name="arrow" size={18} /></span>
      <span className="sv">{value}{unit && <small> {unit}</small>}</span>
      <span className="sx">{children}</span>
      {foot && <span className="sf">{foot}</span>}
    </button>
  );
}

export default function HomeView({ index, char, s, health, setTab, openChar, quiet, task }) {
  const [counts, setCounts] = useState({ assets: 0, folders: 0, cuts: 0 });
  useEffect(() => {
    Promise.all([store.listAssets(), store.listFolders(), store.listCutscenes()])
      .then(([a, f, c]) => setCounts({ assets: a.length, folders: f.length, cuts: c.length }));
  }, []);

  const anims = char.anims.map((a, i) => ({ a, n: a.frames.length - a.off.size, color: SWATCH[i % SWATCH.length] }));
  const frames = anims.reduce((t, x) => t + x.n, 0);
  const allAnims = index.reduce((t, c) => t + c.anims.length, 0);
  const maxN = Math.max(1, ...anims.map((x) => x.n));
  const tools = [health.server, health.ai, health.chat];
  const ready = tools.filter(Boolean).length;
  const recent = [...index].sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 4);
  const callouts = [
    { x: 56, y: 16, side: 'r', label: 'ท่าทาง', value: char.anims.length, unit: 'ท่า', sub: char.view === 'iso' ? 'Isometric' : 'Side-scroller' },
    { x: 44, y: 50, side: 'l', label: 'เฟรมทั้งหมด', value: frames, unit: 'เฟรม', sub: 'พร้อม export' },
    { x: 56, y: 76, side: 'r', label: 'ขนาดช่อง', value: s.cell, unit: 'px', sub: s.px > 1 ? `pixel art ${s.px}×` : 'ภาพเรียบ' },
  ];

  return (
    <div className="home">
      <div className="hello">
        <p className="mut">{greet()},</p>
        <h2>{char.name}</h2>
        <p className="mut">นี่คือภาพรวมสตูดิโอ sprite ของคุณวันนี้</p>
      </div>

      <button className="heroart" onClick={() => setTab('editor')} aria-label={`เปิด ${char.name} ในตัวแก้ไข`}>
        <span className="haze" aria-hidden />
        <CanvasView src={char.hero.clean} size={460} className="heroimg" />
        {callouts.map((c) => (
          <span key={c.label} className={'callout ' + c.side} style={{ left: c.x + '%', top: c.y + '%' }}>
            <i className="dot" aria-hidden />
            <span className="cl">
              <small>{c.label}</small>
              <b>{c.value} <em>{c.unit}</em></b>
              <small>{c.sub}</small>
            </span>
          </span>
        ))}
        <span className="herofoot">แตะเพื่อแก้ไขตัวละครนี้</span>
      </button>

      <div className="stats">
        <Stat tone="mint" title="ตัวละคร" value={index.length} unit="ตัว" foot="ในคลังของคุณ" onOpen={() => setTab('editor')}>
          <span className="thumbs">{index.slice(0, 5).map((c) => <img key={c.id} src={c.thumb} alt="" />)}</span>
        </Stat>
        <Stat tone="peach" title="ท่าทั้งหมด" value={allAnims} unit="ท่า" foot={index.length ? `เฉลี่ย ${(allAnims / index.length).toFixed(1)} ท่าต่อตัว` : ''} onOpen={() => setTab('batch')}>
          <svg viewBox="0 0 200 50" className="wave" preserveAspectRatio="none" aria-hidden>
            <path d="M0 35 C 25 10, 45 10, 70 28 S 115 48, 140 24 S 180 8, 200 20" />
          </svg>
        </Stat>
        <Stat tone="plain" title={`เฟรมของ ${char.name}`} value={frames} unit="เฟรม" foot={anims.length ? `${anims.length} ท่า · ช่อง ${s.cell}px` : 'ยังไม่มีท่า'} onOpen={() => setTab('editor')}>
          <span className="bars">{anims.map((x) => <i key={x.a.id} style={{ height: (x.n / maxN) * 100 + '%' }} title={`${x.a.name}: ${x.n}`} />)}</span>
        </Stat>
        <Stat tone="rose" title="Assets" value={counts.assets} unit="ชิ้น" foot={`${counts.folders} โฟลเดอร์`} onOpen={() => setTab('assets')} />
        <Stat tone="lilac" title="คัตซีน" value={counts.cuts} unit="คลิป" foot="วิดีโอพร้อมเสียง" onOpen={() => setTab('cutscene')} />
        <Stat tone="plain" title="บริการ AI" value={health.ai ? 'พร้อม' : 'ปิด'} foot={`ใช้ได้ ${ready}/3: เซิร์ฟเวอร์ · ภาพ/วิดีโอ · แชท`} onOpen={() => setTab('chat')}>
          <span className="meter"><i style={{ width: (ready / 3) * 100 + '%' }} /></span>
        </Stat>
      </div>

      <div className="homebottom">
      <div className="card timeline">
        <h3>ท่าของ {char.name} <button className="ico soft" onClick={() => setTab('editor')} aria-label="เพิ่มท่า"><Icon name="plus" /></button></h3>
        {anims.length ? (
          <>
            <div className="track" aria-hidden>
              {anims.map((x) => <i key={x.a.id} style={{ flexGrow: x.n, background: x.color }} />)}
            </div>
            <ul className="tl">
              {anims.map((x) => (
                <li key={x.a.id}>
                  <i style={{ background: x.color }} aria-hidden />
                  <span><b>{x.a.name}</b><small>{x.n} เฟรม · {x.a.fps} fps{x.a.loop ? ' · วนซ้ำ' : ''}</small></span>
                  <em className={x.a.gen?.method === 'ai' ? 'ai' : ''}>
                    {x.a.sfx ? 'มีเสียง' : x.a.gen?.method === 'ai' ? 'AI' : x.a.gen ? 'แบบเร็ว' : 'นำเข้า'}
                  </em>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="hint">ยังไม่มีท่า ไปที่ตัวละครเพื่อสร้างท่าแรก</p>}
      </div>

      <div className="card recent">
        <h3>แก้ไขล่าสุด <button className="ico soft" onClick={() => setTab('editor')} aria-label="ไปที่ตัวละคร"><Icon name="arrow" /></button></h3>
        <ul>
          {recent.map((c) => (
            <li key={c.id}>
              <button onClick={() => quiet(task('กำลังเปิด…', () => openChar(c.id)))}>
                <img src={c.thumb} alt="" width={40} height={40} />
                <span><b>{c.name}</b><small>{c.anims.length} ท่า · {c.updated ? ago(c.updated) : ''}</small></span>
                <Icon name="chev" size={18} />
              </button>
            </li>
          ))}
        </ul>
      </div>
      </div>
    </div>
  );
}

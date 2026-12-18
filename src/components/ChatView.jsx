import React, { useEffect, useRef, useState } from 'react';
import * as api from '../lib/api.js';
import * as store from '../lib/store.js';
import { fromDataUrl, autoKey, keyFrame, cropKeyed } from '../lib/sprite.js';
import { generateAnim } from '../lib/generate.js';
import { makeAnim } from '../lib/char.js';
import { findPreset, findDir } from '../lib/presets.js';

// Chat assistant. The server makes one Claude call per step; this component runs the
// tool-use loop because the tools act on the library stored in this browser.
// Kept outside the component so the conversation survives switching tabs.
const session = { messages: [], image: null };
const MAX_STEPS = 12;

const readImage = (f) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result);
  r.onerror = rej;
  r.readAsDataURL(f);
});

export default function ChatView({ health, char, newChar, openChar, withChar, setTab }) {
  const [messages, setMessages] = useState(session.messages);
  const [text, setText] = useState('');
  const [attach, setAttach] = useState(null);
  const [working, setWorking] = useState('');
  const [error, setError] = useState('');
  const file = useRef(null);
  const end = useRef(null);
  const charRef = useRef(char);
  charRef.current = char;

  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [messages, working]);
  const push = (m) => { session.messages = [...session.messages, m]; setMessages(session.messages); };

  // ----- tools -----
  const tools = {
    async create_character({ description, use_attached_image, name, view = 'side' }) {
      let raw;
      if (use_attached_image) {
        if (!session.image) throw new Error('ไม่มีภาพแนบในข้อความ');
        raw = await fromDataUrl(session.image);
      } else {
        if (!health.ai) throw new Error('AI image generation is off (no FAL_KEY on the server). Ask the user to attach an image instead.');
        setWorking('กำลังวาดตัวละคร…');
        raw = await fromDataUrl(await api.genCharacter(description || name, view));
      }
      const c = await newChar(raw, name, view === 'iso' ? 'iso' : 'side', use_attached_image ? 'ภาพแนบในแชท' : 'AI: ' + description);
      return { character_id: c.id, name: c.name, view: c.view };
    },
    async animate_character({ character_id, preset, custom_action, direction, method }) {
      if (method === 'ai' && !health.ai) throw new Error('AI animation is off (no FAL_KEY on the server). Use method "quick" or ask the user to set up the server.');
      let out;
      await withChar(character_id || charRef.current.id, async (c) => {
        const dir = findDir(c.view, direction);
        setWorking(`กำลังสร้างท่า ${preset} ${dir.id} ให้ ${c.name}…`);
        const part = await generateAnim(c.hero, c.view, {
          presetId: preset, dirId: dir.id, custom: custom_action || '', method, frames: findPreset(preset).frames, loopFrame: true,
        }, setWorking);
        out = { character_id: c.id, animation: part.name, frames: part.frames.length };
        return { ...c, anims: [...c.anims, makeAnim(part)] };
      });
      return out;
    },
    async create_asset({ description, folder, name }) {
      if (!health.ai) throw new Error('AI image generation is off (no FAL_KEY on the server).');
      setWorking('กำลังวาด asset…');
      const c = await fromDataUrl(await api.genAsset(description));
      const image = await store.canvasBlob(cropKeyed(keyFrame(c, autoKey([c]))));
      const a = { id: store.newId(), name, folder, created: Date.now(), image };
      await store.saveAsset(a);
      return { asset_id: a.id, folder };
    },
    async list_characters() {
      const open = charRef.current?.id;
      return (await store.listChars()).map((c) => ({ id: c.id, name: c.name, view: c.view, animations: c.anims, open_in_editor: c.id === open }));
    },
    async open_character({ character_id }) {
      const c = await openChar(character_id, { stay: true });
      if (!c) throw new Error('No character with id ' + character_id);
      return { opened: c.name, note: 'The user can see it in the editor tab.' };
    },
  };

  async function runTool(block) {
    try {
      const fn = tools[block.name];
      if (!fn) throw new Error('Unknown tool ' + block.name);
      const out = await fn(block.input || {});
      return { type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(out) };
    } catch (e) {
      return { type: 'tool_result', tool_use_id: block.id, content: 'Error: ' + e.message, is_error: true };
    }
  }

  async function send() {
    if (!text.trim() && !attach) return;
    setError('');
    const content = [];
    if (attach) {
      session.image = attach;
      const [, mediaType, data] = /^data:([^;]+);base64,(.*)$/.exec(attach);
      content.push({ type: 'image', source: { type: 'base64', media_type: mediaType, data } });
    }
    content.push({ type: 'text', text: text.trim() || 'ใช้ภาพนี้' });
    push({ role: 'user', content });
    setText('');
    setAttach(null);
    try {
      for (let step = 0; step < MAX_STEPS; step++) {
        setWorking('Claude กำลังคิด…');
        const r = await api.chat(session.messages);
        push({ role: 'assistant', content: r.content });
        if (r.stop_reason === 'refusal') { setError('Claude ปฏิเสธคำขอนี้ ลองเปลี่ยนคำพูดแล้วส่งใหม่'); break; }
        if (r.stop_reason === 'max_tokens') { setError('คำตอบยาวเกินกำหนดและถูกตัด'); break; }
        const uses = r.content.filter((b) => b.type === 'tool_use');
        if (r.stop_reason !== 'tool_use' || !uses.length) break;
        const results = [];
        for (const u of uses) results.push(await runTool(u)); // one at a time: AI jobs are heavy
        push({ role: 'user', content: results });
        if (step === MAX_STEPS - 1) setError('หยุดที่ ' + MAX_STEPS + ' ขั้นเพื่อกันวนไม่จบ พิมพ์ “ต่อ” เพื่อให้ทำต่อ');
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setWorking('');
    }
  }

  const reset = () => { session.messages = []; session.image = null; setMessages([]); setError(''); };

  return (
    <main className="chat">
      <div className="card chatbox">
        <h2>ผู้ช่วยแชท <small>บอกว่าอยากได้ตัวละครหรือท่าอะไร หรือแนบภาพมา</small></h2>
        {!health.chat && (
          <p className="status">ผู้ช่วยแชทยังไม่พร้อม: บนเครื่องที่รันเซิร์ฟเวอร์ ให้รัน <code>ant auth login</code> หรือใส่ ANTHROPIC_API_KEY ใน .env แล้วเปิดเซิร์ฟเวอร์ใหม่</p>
        )}
        <div className="log" aria-live="polite">
          {!messages.length && (
            <div className="hint">
              ลองพิมพ์:
              <ul>
                <li><button className="link" onClick={() => setText('สร้างอัศวินตัวเล็ก ถือดาบ แบบ pixel art พร้อมท่าเดิน วิ่ง กระโดด โจมตี')}>สร้างอัศวินพร้อมท่าเดิน วิ่ง กระโดด โจมตี</button></li>
                <li><button className="link" onClick={() => setText('ตัวละครที่เปิดอยู่ ขอท่ายืนเฉยกับท่าโดนตี แบบเร็ว')}>ขอท่ายืนเฉยกับท่าโดนตีให้ตัวที่เปิดอยู่</button></li>
                <li><button className="link" onClick={() => setText('วาดยาฟื้นพลังขวดแดง เก็บในโฟลเดอร์ Items')}>วาดยาฟื้นพลัง เก็บใน Items</button></li>
              </ul>
            </div>
          )}
          {messages.map((m, i) => <Msg key={i} m={m} results={messages[i + 1]} onOpen={(id) => openChar(id).then(() => setTab('editor'))} />)}
          {working && <p className="status busy">{working}</p>}
          {error && <p className="status err">{error}</p>}
          <div ref={end} />
        </div>
        <form className="composer" onSubmit={(e) => { e.preventDefault(); if (!working) send(); }}>
          {attach && <span className="att"><img src={attach} alt="ภาพแนบ" /><button type="button" className="x" onClick={() => setAttach(null)} aria-label="เอาภาพออก">×</button></span>}
          <textarea id="chatInput" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="พิมพ์ข้อความ… (Enter ส่ง, Shift+Enter ขึ้นบรรทัดใหม่)"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!working) send(); } }}
            onPaste={async (e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/')); if (f) setAttach(await readImage(f)); }} />
          <div className="row">
            <button type="button" onClick={() => file.current.click()}>แนบภาพ</button>
            <button type="submit" className="pri" disabled={!!working || !health.chat}>ส่ง</button>
            <button type="button" onClick={reset} disabled={!!working}>เริ่มแชทใหม่</button>
          </div>
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden
            onChange={async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) setAttach(await readImage(f)); }} />
        </form>
      </div>
    </main>
  );
}

const TOOL_LABEL = {
  create_character: 'สร้างตัวละคร', animate_character: 'สร้างท่า', create_asset: 'วาด asset',
  list_characters: 'ดูคลังตัวละคร', open_character: 'เปิดตัวละคร',
};

function Msg({ m, results, onOpen }) {
  if (m.role === 'user') {
    if (m.content.every((b) => b.type === 'tool_result')) return null; // shown with the tool call
    return (
      <div className="msg me">
        {m.content.map((b, i) => b.type === 'text' ? <p key={i}>{b.text}</p>
          : b.type === 'image' ? <img key={i} src={`data:${b.source.media_type};base64,${b.source.data}`} alt="ภาพแนบ" /> : null)}
      </div>
    );
  }
  const res = new Map((results?.role === 'user' ? results.content : []).filter((b) => b.type === 'tool_result').map((b) => [b.tool_use_id, b]));
  return (
    <div className="msg bot">
      {m.content.map((b, i) => {
        if (b.type === 'text') return b.text.split(/\n{2,}/).map((t, k) => <p key={i + '.' + k}>{t}</p>);
        if (b.type !== 'tool_use') return null;
        const r = res.get(b.id);
        let id = null;
        try { id = r && !r.is_error && JSON.parse(r.content).character_id; } catch { /* not JSON */ }
        return (
          <div key={i} className={'tool' + (r?.is_error ? ' err' : '')}>
            <b>{r ? (r.is_error ? '✕' : '✓') : '…'} {TOOL_LABEL[b.name] || b.name}</b>
            <small>{b.input.name || b.input.preset || b.input.description || ''} {b.input.direction || ''}</small>
            {r?.is_error && <small>{r.content}</small>}
            {id && <button className="link" onClick={() => onOpen(id)}>เปิดในตัวแก้ไข</button>}
          </div>
        );
      })}
    </div>
  );
}

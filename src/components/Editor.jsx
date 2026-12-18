import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  loadFiles, autoKey, keyAnim, renderAll, layoutSheet, drawSheet, sheetMeta, godotTres, makeGif, saveFile,
  fileToCanvas, fromDataUrl, toDataUrl,
} from '../lib/sprite.js';
import { generateAnim, NO_KEY } from '../lib/generate.js';
import { findPreset } from '../lib/presets.js';
import { buildZip, buildShowcase } from '../lib/zip.js';
import * as api from '../lib/api.js';
import { makeHero, makeAnim } from '../lib/char.js';
import CharacterPanel from './CharacterPanel.jsx';
import AnimatePanel from './AnimatePanel.jsx';
import AnimTabs from './AnimTabs.jsx';
import { KeyPanel, StylePanel, ExportPanel } from './Panels.jsx';
import Preview from './Preview.jsx';
import ScenePreview from './ScenePreview.jsx';
import SheetView from './SheetView.jsx';
import FrameStrip from './FrameStrip.jsx';

export default function Editor({ s, set, health, task, quiet, busy, setBusy, char, setChar }) {
  const [activeId, setActiveId] = useState(char.anims[0]?.id);
  const [current, setCurrent] = useState(-1);
  const sheetRef = useRef(null);
  const ai = health.ai;
  const { hero, anims, view } = char;
  const active = anims.find((a) => a.id === activeId) || anims[0];

  const patch = (p) => setChar((c) => ({ ...c, ...p }));
  const patchAnim = (id, p) => setChar((c) => ({ ...c, anims: c.anims.map((a) => (a.id === id ? { ...a, ...p } : a)) }));
  const addAnim = (part) => {
    const a = makeAnim(part);
    setChar((c) => ({ ...c, anims: [...c.anims, a] }));
    setActiveId(a.id);
  };

  // ----- render -----
  const keyedList = useMemo(() => anims.map(keyAnim), [anims]);
  const style = { cell: s.cell, pad: s.pad, px: s.px, cols: s.cols, outline: s.outline };
  const groups = useMemo(() => renderAll(anims, keyedList, style), [anims, keyedList, s.cell, s.pad, s.px, s.cols, s.outline]); // eslint-disable-line react-hooks/exhaustive-deps
  const lay = useMemo(() => layoutSheet(groups, s.cell, s.ncol), [groups, s.cell, s.ncol]);
  const group = groups.find((g) => g.anim.id === active?.id);
  const count = groups.reduce((n, g) => n + g.cells.length, 0);
  const onDraw = useCallback((c, l) => drawSheet(c, l), []);
  useEffect(() => setCurrent(-1), [activeId]);

  // ----- character -----
  const setHero = (raw, label, key) => patch({ hero: makeHero(raw, label, key) });
  const onUpload = (f) => quiet(task('กำลังเปิดภาพ…', async () => setHero(await fileToCanvas(f), 'อัปโหลด: ' + f.name)));
  const onGenerate = (prompt) => quiet(task('AI กำลังวาดตัวละคร…', async () => {
    setHero(await fromDataUrl(await api.genCharacter(prompt, view)), 'AI: ' + prompt);
  }));
  const onAiRemove = () => quiet(task('AI กำลังลบพื้นหลัง…', async () => {
    setHero(await fromDataUrl(await api.removeBg(toDataUrl(hero.raw))), hero.label + ' (AI ลบพื้นหลัง)', NO_KEY);
  }));

  // ----- animations -----
  const onCreate = (gen) => quiet(task('กำลังสร้างท่า…', async () => {
    addAnim(await generateAnim(hero, view, gen, setBusy));
  }));
  const onRegen = (id) => {
    const a = anims.find((x) => x.id === id);
    quiet(task(`กำลังสร้างท่า ${a.name} ใหม่…`, async () => {
      const part = await generateAnim(hero, a.gen.view || view, { ...a.gen }, setBusy);
      patchAnim(id, { frames: part.frames, key: part.key, label: part.label + ' (สร้างใหม่)', off: new Set() });
    }));
  };
  const onSfx = (id) => {
    const a = anims.find((x) => x.id === id);
    const p = findPreset(a.gen?.presetId);
    const prompt = a.gen?.presetId === 'custom' ? a.gen.custom : p.sfx || `${a.name.replace(/_/g, ' ')} sound effect for a 2D game`;
    const sec = Math.max(1, Math.min(8, Math.round((a.frames.length / a.fps) * 10) / 10));
    quiet(task('AI กำลังสร้างเสียง…', async () => patchAnim(id, { sfx: await api.sfx(prompt + ', game sound effect', sec) })));
  };
  const onImport = (files) => files.length && quiet(task('กำลังอ่านไฟล์…', async () => {
    const r = await loadFiles(files, s, setBusy);
    addAnim({ name: files[0].name.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '_') || 'anim', frames: r.frames, label: r.label, fps: r.fps || 10, key: autoKey(r.frames) });
  }));
  const onRemove = (id) => {
    const i = anims.findIndex((a) => a.id === id);
    const rest = anims.filter((a) => a.id !== id);
    patch({ anims: rest });
    setActiveId(rest[Math.max(0, i - 1)]?.id);
  };
  const onMove = (id, d) => {
    const i = anims.findIndex((a) => a.id === id), j = i + d;
    if (j < 0 || j >= anims.length) return;
    const next = [...anims];
    [next[i], next[j]] = [next[j], next[i]];
    patch({ anims: next });
  };
  const onToggle = (i) => {
    const off = new Set(active.off);
    off.has(i) ? off.delete(i) : off.add(i);
    patchAnim(active.id, { off });
  };

  // ----- export -----
  const base = s.sheetName || 'spritesheet';
  const ex = {
    png: () => sheetRef.current.toBlob((b) => saveFile(base + '.png', b), 'image/png'),
    json: () => saveFile(base + '.json', new Blob([JSON.stringify(sheetMeta(groups, lay, s.cell, base + '.png'), null, 2)], { type: 'application/json' })),
    godot: () => saveFile(base + '.tres', new Blob([godotTres(groups, lay, s.cell, base + '.png')], { type: 'text/plain' })),
    gif: () => group?.cells.length && quiet(task('กำลังทำ GIF…', async () => saveFile(`${group.anim.name}.gif`, await makeGif(group.cells, group.anim, s.gifScale)))),
    zip: () => quiet(task('กำลังรวม ZIP…', async () => saveFile(base + '.zip',
      await buildZip({ groups, cell: s.cell, ncol: s.ncol, base, char, gifScale: s.gifScale, onStatus: setBusy })))),
    showcase: () => quiet(task('กำลังทำหน้าโชว์ผลงาน…', async () => saveFile(`${char.name || 'showcase'}.html`,
      await buildShowcase({ groups, cell: s.cell, ncol: s.ncol, char, gifScale: s.gifScale })))),
  };

  return (
    <main className="editor">
      <aside>
        <CharacterPanel char={char} ai={ai} busy={!!busy} onName={(name) => patch({ name })} onView={(v) => patch({ view: v })}
          onUpload={onUpload} onGenerate={onGenerate} onAiRemove={onAiRemove}
          onKey={(key) => setHero(hero.raw, hero.label, key)} />
        <AnimatePanel ai={ai} busy={!!busy} s={s} set={set} view={view} onCreate={onCreate} onImport={onImport} key={view} />
        {active && <KeyPanel anim={active} onKey={(key) => patchAnim(active.id, { key })} onAuto={() => patchAnim(active.id, { key: autoKey(active.frames) })} />}
        <StylePanel s={s} set={set} />
        <ExportPanel s={s} set={set} ex={ex} activeName={active?.name || ''} />
      </aside>
      <section>
        {anims.length ? (
          <>
            <AnimTabs anims={anims} activeId={active.id} groups={groups} onSelect={setActiveId} onPatch={patchAnim}
              onRemove={onRemove} onMove={onMove} onRegen={onRegen} onSfx={onSfx} ai={ai} busy={!!busy} />
            <div className="stage">
              <Preview cells={group?.cells || []} fps={active.fps} ping={active.ping} cell={s.cell} onFrame={setCurrent} />
              <ScenePreview group={group} cell={s.cell} view={view} />
            </div>
            <FrameStrip keyed={keyedList[anims.indexOf(active)]} cells={group?.cells || []} off={active.off} current={current} onToggle={onToggle} label={active.label} />
          </>
        ) : (
          <div className="card empty"><h2>ยังไม่มีท่า</h2><p className="hint">เลือกท่าทางทางซ้ายแล้วกด “สร้างท่า” หรือลากวิดีโอ/GIF มาวาง</p></div>
        )}
        <SheetView ref={sheetRef} lay={lay} count={count} onDraw={onDraw} />
      </section>
    </main>
  );
}

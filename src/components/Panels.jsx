import React from 'react';
import { KeyFields, Range, Num, Check, Select } from './fields.jsx';

export function KeyPanel({ anim, onKey, onAuto }) {
  return (
    <fieldset>
      <legend>3. ลบพื้นหลังของท่า “{anim.name}”</legend>
      <KeyFields value={anim.key} onChange={onKey} idp="anim-" />
      <button onClick={onAuto}>ตั้งค่าอัตโนมัติจากมุมภาพ</button>
    </fieldset>
  );
}

export function StylePanel({ s, set }) {
  return (
    <fieldset>
      <legend>4. ขนาดและสไตล์ (ทุกท่า)</legend>
      <Select label="ขนาดช่อง (px)" k="cell" obj={s} set={set} num options={[32, 48, 64, 96, 128, 256].map((n) => [n, n])} />
      <Range label="ระยะขอบในช่อง" k="pad" obj={s} set={set} min={0} max={20} />
      <Range label="ความหยาบ pixel art" k="px" obj={s} set={set} min={1} max={8} />
      <Num label="จำกัดจำนวนสี (0 = ไม่จำกัด)" k="cols" obj={s} set={set} min={0} max={64} />
      <Check label="ขอบดำรอบตัว" k="outline" obj={s} set={set} />
    </fieldset>
  );
}

export function ExportPanel({ s, set, ex, activeName }) {
  return (
    <fieldset>
      <legend>5. Export</legend>
      <label>ชื่อไฟล์
        <input type="text" id="sheetName" className="txt" value={s.sheetName} onChange={(e) => set({ sheetName: e.target.value })} />
      </label>
      <Num label="คอลัมน์ต่อแถว (0 = ท่าละแถว)" k="ncol" obj={s} set={set} min={0} max={32} />
      <button className="pri full" id="zipBtn" onClick={ex.zip}>ดาวน์โหลด ZIP ครบชุด</button>
      <p className="hint">PNG + JSON + Godot .tres + sheet แยกท่า + GIF + เสียง + หน้าโชว์ผลงาน</p>
      <div className="row">
        <button onClick={ex.png}>PNG</button>
        <button onClick={ex.json}>JSON</button>
        <button onClick={ex.godot}>Godot .tres</button>
        <button onClick={ex.showcase}>หน้าโชว์ผลงาน</button>
      </div>
      <div className="row">
        <button onClick={ex.gif}>GIF ท่า “{activeName}”</button>
        <Select label="ขยาย" k="gifScale" obj={s} set={set} num options={[[1, '1×'], [2, '2×'], [4, '4×']]} />
      </div>
      <details>
        <summary>ใช้กับเอนจินไหนยังไง</summary>
        <ul className="hint">
          <li><b>Phaser / PixiJS:</b> โหลด PNG + JSON เป็น atlas แล้วใช้ frameTags สร้างอนิเมชัน</li>
          <li><b>Godot 4:</b> วาง PNG กับ .tres ไว้โฟลเดอร์ราก res:// แล้วลาก .tres ใส่ AnimatedSprite2D</li>
          <li><b>Unity:</b> Sprite Mode = Multiple → Sprite Editor → Slice → Grid By Cell Size = {s.cell}×{s.cell}</li>
          <li><b>GameMaker / RPG Maker:</b> นำเข้า PNG แบบ strip/grid ขนาดช่อง {s.cell}px</li>
        </ul>
      </details>
    </fieldset>
  );
}

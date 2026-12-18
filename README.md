# Sprite sheet maker

เว็บแอปส่วนตัวสำหรับทำ sprite sheet เกม 2D จากภาพตัวละครภาพเดียว
(React + Vite หน้าเว็บ, Express เซิร์ฟเวอร์, fal.ai สำหรับภาพ/วิดีโอ/เสียง, Claude สำหรับผู้ช่วยแชท)

## ฟังก์ชัน

| หน้า | ทำอะไรได้ | ต้องใช้ |
|---|---|---|
| **ตัวละคร** | คลังตัวละคร (ค้นหา, สร้างใหม่, ลบ) บันทึกอัตโนมัติในเบราว์เซอร์ | |
| | อัปโหลดภาพ, ลบพื้นหลังด้วยสี/จากขอบภาพ | |
| | วาดตัวละครจากข้อความ, ลบพื้นหลังด้วย AI | FAL_KEY |
| | มุมมอง Side-scroller (4 ทิศ) หรือ Isometric (8 ทิศ) | |
| | ท่าสำเร็จรูป idle, walk, run, jump, attack, hurt, death + ท่ากำหนดเอง | |
| | โหมดเร็ว (ขยับทั้งภาพ ไม่ใช้ AI) / โหมด AI (ขยับแขนขาจริง) | FAL_KEY สำหรับ AI |
| | กำหนดเฟรมแรก/เฟรมสุดท้ายเอง, “จบที่ท่าเดิม” ให้วนลื่น | FAL_KEY |
| | สร้างท่าใหม่ (regenerate) ด้วยการตั้งค่าเดิม, สร้างเสียงประกอบต่อท่า | FAL_KEY |
| | นำเข้าวิดีโอ / GIF / ภาพหลายภาพ, ตัดเฟรม, fps, เล่นไป-กลับ, วนซ้ำ | |
| | ดูตัวอย่างในฉากเกม (ทุ่งหญ้า, ป่ากลางคืน, ดันเจี้ยน, isometric) ฉากเลื่อนตามท่าเดิน/วิ่ง | |
| | สไตล์: ขนาดช่อง, pixel art, จำกัดสี, ขอบดำ | |
| | Export: **ZIP ครบชุด**, PNG, JSON (Phaser/PixiJS/TexturePacker + frameTags), Godot 4 `.tres`, GIF, หน้าโชว์ผลงาน HTML | |
| **Assets** | โฟลเดอร์ Equipment / Items / Effects / Props + สร้างโฟลเดอร์เอง, อัปโหลด, ดาวน์โหลด PNG | |
| | วาด asset จากข้อความ, ลบพื้นหลังด้วย AI | FAL_KEY |
| **Batch** | เลือกหลายตัวละคร × ชุดท่า (moveset) แล้วสร้างเป็นคิว, สร้างชุดท่าเองได้ | FAL_KEY สำหรับ AI |
| **คัตซีน** | วิดีโอสั้นจากข้อความ (+ ภาพตัวละครเป็นภาพอ้างอิง) พร้อมเสียงประกอบ | FAL_KEY |
| **ผู้ช่วยแชท** | พิมพ์/แนบภาพ แล้วให้ Claude สร้างตัวละคร ท่า และ asset ให้ | Claude |
| **MCP server** | ให้ Claude Code / Claude Desktop สร้างตัวละครและ sprite sheet ได้เอง | FAL_KEY |
| **Plugin** | Godot 4 และ Unity: สร้าง sprite sheet จากในเอนจิน | FAL_KEY |

“หน้าโชว์ผลงาน” เป็นไฟล์ HTML ไฟล์เดียว (GIF ทุกท่า, sheet, เสียง) อัปโหลดขึ้น GitHub Pages, itch.io หรือ Netlify Drop เพื่อแชร์ได้

## รัน

```bash
npm install
cp .env.example .env
```

ใส่ `FAL_KEY` จาก https://fal.ai/dashboard/keys ใน `.env` สำหรับผู้ช่วยแชท ให้ล็อกอิน Claude บนเครื่องนี้ครั้งเดียว:

```bash
ant auth login   # หรือใส่ ANTHROPIC_API_KEY ใน .env
```

(ถ้าใช้ Claude Code อยู่แล้วมันเตือนว่า `/login` ใกล้หมดอายุ ให้รัน `/login` ก่อน ไม่อย่างนั้น Claude Code อาจสลับไปใช้ล็อกอินนี้แทน ซึ่งจะคิดเงินกับองค์กรใน Console)

```bash
npm run dev      # พัฒนา: http://localhost:5173
```

ใช้งานจริง (เซิร์ฟเวอร์ตัวเดียวทั้งหน้าเว็บและ API):

```bash
npm run build
npm start        # http://localhost:8787
```

ไม่มี key ก็ใช้ได้ทุกอย่างที่ไม่ต้องใช้ AI (โหมดเร็ว, นำเข้าไฟล์, ฉากเกม, export ทั้งหมด)

## ค่าใช้จ่าย (คิดตามการใช้ ราคาเปลี่ยนได้)

- **fal.ai**: แพงสุดคือวิดีโอท่าทาง/คัตซีน (Kling ราว $0.25–0.5 ต่อ 5 วินาที, โหมดวนลื่นใช้รุ่น pro แพงกว่า), วาดภาพและลบพื้นหลังถูกมาก, เสียงราคาต่ำ
- **Claude**: ผู้ช่วยแชทใช้ `claude-opus-5-5` ระดับ effort ต่ำ คิดตาม token ราว $4 / $20 ต่อล้าน token (input/output)
- เปลี่ยนโมเดลได้ใน `.env`

## ผู้ช่วยแชททำงานยังไง

เครื่องมือของแชท (สร้างตัวละคร, สร้างท่า, ดูคลัง) ทำงานกับคลังที่เก็บในเบราว์เซอร์ เบราว์เซอร์จึงเป็นคนวนลูป:
ส่งบทสนทนาไป `POST /api/chat` → เซิร์ฟเวอร์เรียก Claude Messages API หนึ่งครั้ง → ถ้า Claude ขอใช้เครื่องมือ
เบราว์เซอร์รันเครื่องมือแล้วส่งผลกลับไปอีกรอบ (สูงสุด 12 รอบต่อข้อความ) key อยู่ที่เซิร์ฟเวอร์เท่านั้น
เปิด refusal fallback ไว้: ถ้าตัวกรองความปลอดภัยปฏิเสธ API จะลองโมเดลสำรองให้ในคำขอเดียวกัน

## MCP server (Claude Code / Claude Desktop)

```bash
claude mcp add sprite-maker -- node /full/path/to/server/mcp.js
```

เครื่องมือ: `generate_character`, `generate_asset`, `create_spritesheet`, `create_cutscene` ไฟล์ถูกบันทึกใน `./sprites`
(หรือ `out_dir` ที่ระบุ) ต้องมี `FAL_KEY` ใน `.env` ของโปรเจกต์นี้

## Plugin เกมเอนจิน

ทั้งสองตัวเรียก `POST /api/sprite` ของเซิร์ฟเวอร์นี้ ให้รัน `npm start` ไว้ก่อน

- **Godot 4**: คัดลอก `plugins/godot/addons/sprite_maker` ไปที่ `res://addons/` → Project Settings → Plugins → เปิด Sprite Maker
  เลือกภาพตัวละคร ท่า ทิศ แล้วกด Generate จะได้ `<ชื่อ>.png` และ `<ชื่อ>.tres` (SpriteFrames) ลากใส่ AnimatedSprite2D ได้เลย
- **Unity**: คัดลอก `plugins/unity/Editor/SpriteMakerWindow.cs` ไปที่ `Assets/Editor/` → เมนู Window → Sprite Maker
  ลาก texture ตัวละครใส่ กด Generate จะได้ PNG ที่ตัดเป็น sprite ตาม grid แล้ว

## REST API

```
GET  /api/health                                              -> { ai, chat, models }
POST /api/character  { prompt, view? }                        -> { image: dataURL }
POST /api/asset      { prompt }                               -> { image: dataURL }
POST /api/remove-bg  { image }                                -> { image: dataURL (PNG โปร่งใส) }
POST /api/animate    { image, prompt, tail?, duration? }      -> video/mp4
POST /api/cutscene   { prompt, image?, audio?, audioPrompt?, duration? } -> video/mp4
POST /api/sfx        { prompt, duration? }                    -> audio
POST /api/sprite     { image, preset|action, view?, direction?, frames?, cell?, name?, loop_frame? }
                                                              -> { png: base64, json, cols, rows }
POST /api/chat       { messages }                             -> { content, stop_reason, stop_details }
```

## โครงสร้าง

- `server/index.js` เส้นทาง API และเสิร์ฟหน้าเว็บ · `server/ai.js` เรียก fal.ai · `server/pipeline.js` วิดีโอ → sprite sheet ด้วย ffmpeg
- `server/chat.js` ผู้ช่วยแชท (Claude) · `server/mcp.js` MCP server
- `src/App.jsx` โครงหน้าและคลังตัวละคร · `src/components/` แต่ละหน้า
- `src/lib/sprite.js` ประมวลผลภาพ: ลบพื้นหลัง จัดขนาด pixel art จัด sheet JSON Godot GIF
- `src/lib/generate.js` สร้างท่า (ใช้ร่วมกันทั้ง editor, batch, แชท) · `src/lib/store.js` คลังใน IndexedDB
- `src/lib/scene.js` ฉากเกม · `src/lib/zip.js` + `src/lib/showcase.js` export ZIP และหน้าโชว์ผลงาน
- `plugins/` Godot และ Unity

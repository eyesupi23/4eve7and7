# 4EVE HOME — เกมเลี้ยงสัตว์ 8-bit แบบช่วยกันเลี้ยง

React + TypeScript + Tailwind CSS v4 + Vite

## เริ่มใช้งาน
```bash
npm install
npm run dev      # เปิดที่ http://localhost:5173
npm run build    # ได้ไฟล์เว็บในโฟลเดอร์ dist/
```

## ขึ้นออนไลน์ (Supabase + Vercel)

### 1. Supabase
1. สร้างโปรเจกต์ใหม่ที่ supabase.com
2. **SQL Editor** → วางไฟล์ `supabase/schema.sql` ทั้งไฟล์ → Run (รันครั้งเดียวตอนโปรเจกต์ยังว่าง)
   แล้ววาง `supabase/race.sql` ต่อ → Run (ระบบแข่งวิ่ง รันซ้ำได้ไม่พัง)
3. **Authentication → Sign In / Providers** → เปิด **Allow anonymous sign-ins**
4. **Project Settings → API** → คัดลอก Project URL และ anon (publishable) key
5. **ตั้งรหัสแอดมิน** (ไฟล์ schema ใส่รหัสสุ่มไว้ ต้องตั้งเอง และอย่าเขียนรหัสจริงลงในไฟล์ที่ขึ้น git) รันใน SQL Editor:
   `update public.app_secrets set value = 'รหัสของคุณ' where key = 'admin_code';`

### 2. ลองในเครื่อง
```bash
cp .env.example .env.local   # แล้วใส่ URL กับ key
npm run dev
```
ไม่มี `.env.local` = เล่นแบบออฟไลน์ เก็บในเบราว์เซอร์อย่างเดียว (`?test` ใช้ได้เฉพาะโหมดนี้)

### 3. Vercel
1. เอาโปรเจกต์ขึ้น GitHub แล้ว Import ที่ vercel.com (Framework: Vite, Build: `npm run build`, Output: `dist`)
2. **Settings → Environment Variables** ใส่ `VITE_SUPABASE_URL` และ `VITE_SUPABASE_ANON_KEY` แล้ว Deploy
   (เว็บใช้ลิงก์แบบ `#/room/...` ไม่ต้องตั้ง rewrite)

## รูปแบบการเลี้ยง
- **7 ห้อง ตามตัวละคร** — เลือกห้องจากหน้าแรก ทุกคนที่เข้าห้องเดียวกันช่วยกันเลี้ยงตัวเดียวกัน
- **ค่าสถานะ 4 อย่าง**: อิ่ม · พลัง (ง่วง) · ไม่เหงา · สะอาด ลดลงช้า ๆ ตามเวลาจริง (อิ่มจากเต็มถึงหมดราว 16 ชม.)
  หลับเองเมื่อพลังเหลือน้อย ตื่นเองเมื่อพลังเต็ม อึทุก ~2.5 ชม. ถ้าไม่หิว
- **เหรียญเป็นของแต่ละคน** ได้จากมินิเกม (สูงสุด 30 ต่อรอบ, 300 ต่อวัน)
- **คลังอาหารเป็นของห้อง** ใครก็ซื้อเติมได้ด้วยเหรียญตัวเอง แล้วทุกคนป้อนจากคลังกลาง
  อาหารแต่ละชนิดให้ผลต่างกัน และแต่ละตัวมีของโปรด (ให้ "ไม่เหงา" เพิ่ม)
- **มินิเกม**: รับของกิน (30 วินาที) · จับคู่เพื่อน ๆ

## โครงสร้าง
- `src/data/rules.ts` — กติกาทั้งหมดเป็นฟังก์ชันล้วน: อัตราลด, `advance()` คิดค่าจากเวลาที่ผ่านไป, `check()` / `apply()` สำหรับการกระทำ
- `src/data/foods.ts` — รายการอาหาร ราคา ผลลัพธ์ และของโปรดของแต่ละตัว
- `src/data/backend.ts` — ชั้นข้อมูล `Backend` (หน้าจอคุยกับ interface นี้อย่างเดียว)
  ตอนนี้ใช้ `createLocalBackend()` เก็บใน localStorage — **เปิดสองแท็บ = จำลองสองคนเลี้ยงห้องเดียวกัน**
- `src/data/supabaseBackend.ts` — เวอร์ชันออนไลน์ของ `Backend` (ใช้อัตโนมัติเมื่อตั้งค่า Supabase ไว้)
- `supabase/schema.sql` — ตาราง + ฟังก์ชันฝั่งเซิร์ฟเวอร์ + RLS + realtime (ตรวจกับ Postgres แล้ว)
- `src/components/Lobby.tsx` — หน้าเลือกห้อง
- `src/components/RoomView.tsx` — ในห้อง: ฉาก, สถานะ, ปุ่มดูแล, คลังอาหาร (ป้อน/ซื้อ), ใครมาช่วยเลี้ยงบ้าง
- `src/components/Room.tsx` + `PetActor.tsx` — ฉากห้องและพฤติกรรม/แอนิเมชันของน้อง
- `src/components/games/` — มินิเกม (`GamesHub`, `CatchGame`, `MemoryGame`)
- `src/sprites.ts` — โหลดรูปตัวละครจาก `src/assets/characters/<ชื่อ>/` อัตโนมัติ
- `src/pixel.ts` — แปลงรูปตัวละครและไอคอนเป็นพิกเซลอาร์ต 8-bit ในเบราว์เซอร์

## ต่อ Supabase (ภายหลัง)
1. รัน `supabase/schema.sql` ในโปรเจกต์ Supabase และเปิด Anonymous sign-in
2. เขียน `createSupabaseBackend()` ที่ทำตาม interface `Backend` ใน `backend.ts`:
   `rooms()` อ่านตาราง `rooms` + `room_stock` + `room_events`, `subscribe()` ใช้ realtime,
   `act()` → `rpc('room_act')`, `buy()` → `rpc('buy_food')`, `reward()` → `rpc('claim_reward')`, `rename()` → `rpc('rename_me')`
3. เปลี่ยน `export const backend = createLocalBackend()` เป็นตัวใหม่ หน้าจอไม่ต้องแก้

ตัวเลขในฟังก์ชัน SQL ต้องตรงกับ `rules.ts` เสมอ (หน้าจอใช้ `advance()` คิดค่าระหว่างรออัปเดตจากเซิร์ฟเวอร์)

## ปรับแต่ง
- อัตราลด / การหลับ / อึ: `RATES`, `AUTO_SLEEP`, `POOP_EVERY_MIN` ใน `rules.ts`
- ผลของการเล่น ลูบ อาบน้ำ: `apply()` ใน `rules.ts`
- เพดานเหรียญ: `GAME_COIN_CAP`, `DAILY_COIN_CAP`, เหรียญเริ่มต้น `START_COINS`
- อาหาร ราคา ของโปรด: `foods.ts`
- เพิ่มตัวละคร: แตกเฟรม GIF เป็น `assets/characters/<ชื่อ>/placeholder/f0…f8.webp` (ครอปชิดตัว สูง 300px)
  แล้วเพิ่มใน `META` ของ `sprites.ts` (ถ้าลำดับเฟรมต่างจากเดิม ใส่ `frameMap`), เพิ่มของโปรดใน `foods.ts` และเพิ่มห้องใน `schema.sql`
- ความละเอียด 8-bit: `SPRITE_H`, `CHAR_COLORS`, `ICON_SCALE` ใน `pixel.ts`

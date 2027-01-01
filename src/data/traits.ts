/**
 * Each kid's personality: what it loves and what runs out faster.
 * Pure data, read by rules.ts. supabase/schema.sql has the same numbers (table `traits`).
 */
import type { CharId } from '../sprites'
import type { Stats } from './rules'

export interface Trait {
  /** shown in the room, e.g. ขี้เหงา */
  label: string
  /** one line explaining it */
  desc: string
  /** multiplies how fast each stat drops (1 = normal), awake and asleep */
  decay?: Partial<Stats>
  /** loves sleeping: goes to bed earlier (energy under 50, not 30) and only wakes at 90 (not 50), see rules.ts SLEEP_RULES */
  sleepy?: boolean
  /** never says "ยังตัวหอมอยู่": can have a bath any time, even when the bar is full */
  bathAnytime?: boolean
  /** multiplies the ความอิ่ม a food gives (normal 1) */
  feedFull?: number
  /** extra ความสุข from any food (normal 0) */
  feedLove?: number
  /** ความสุข from playing ball (normal 12) */
  playLove?: number
  /** energy used by playing ball (normal 8) */
  playEnergy?: number
  /** ความสุข from a pat on the head (normal 3) */
  petLove?: number
  /** extra ความสุข from a bath (normal 0) */
  cleanLove?: number
  /** multiplies how much each poop on the floor dirties it (normal 1) */
  poopDirt?: number
}

export const TRAITS: Record<CharId, Trait> = {
  ryu: {
    label: 'แอคหล่อได้ แต่ก็ขี้เหงาด้วย',
    desc: 'ความสุขลดเร็วกว่าตัวอื่น เพราะอยากเล่นกับทุกคน ถูกลูบหัวหรือเล่นด้วยจะดีใจมากกก',
    decay: { love: 1.6 },
    playLove: 15,
    petLove: 5,
  },
  fasol: {
    label: 'ชอบทเวิร์ค แต่ก็ชอบนอน',
    desc: 'พลังหมดเร็ว ง่วงง่าย พาเข้านอนได้ตั้งแต่พลังต่ำกว่า 50% แต่ปลุกยาก ต้องนอนจนพลังถึง 90%',
    decay: { energy: 1.75 },
    sleepy: true,
  },
  beni: {
    label: 'ชอบกระโดดและชอบให้คนมากระโดดด้วยกัน',
    desc: 'ชอบเล่นมากกก พลังเหลือล้น เหนื่อยยากแต่ก็ขี้เหงามากเช่นกัน',
    decay: { love: 1.3 },
    playLove: 18,
    playEnergy: 6,
  },
  capi: {
    label: 'ชอบเต้นบีบอย แต่บีบอยก็หิวเป็น',
    desc: 'หิวเร็วกว่าใครเพื่อน กินอะไรก็แฮปปี้โดยเฉพาะราเมงถ้วยโปรด',
    decay: { full: 1.5 },
    feedFull: 1.2,
    feedLove: 3,
  },
  peachy: {
    label: 'ชอบกิจกรรมทุกรูปแบบ โดยเฉพาะเชิดสิงโต',
    desc: 'มาเล่นด้วยกันเยอะๆ น้า พลังของ OTTER สามารถเล่นได้ท้างงงวัน',
    decay: { love: 1.3 },
    playLove: 18,
    playEnergy: 6,
  },
  bb: {
    label: 'รักสะอาดแถมมาดเก่ง',
    desc: 'ผมคือสุดหล่อ เพราะงั้นอาบน้ำให้ผมบ่อยๆ นะคับ จะได้ตัวหอมๆ',
    decay: { clean: 2 },
    poopDirt: 1.5,
    cleanLove: 8,
    bathAnytime: true,
  },
  benbo: {
    label: 'ใช้เอเนอจี้เก่ง เลยกินเก่งไปด้วย',
    desc: 'หิวเร็วหน่อย แต่กินอะไรก็อิ่ม กินอะไรก็แฮปปี้ โดยเฉพาะแซลม่อนของโปรด',
    decay: { full: 1.5 },
    feedFull: 1.2,
    feedLove: 3,
  },
}

export const traitOf = (id: CharId): Trait => TRAITS[id] ?? { label: '', desc: '' }

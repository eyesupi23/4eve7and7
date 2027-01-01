import type { CharId } from '../sprites'

export type FoodId = 'grass' | 'water' | 'cookie' | 'rice' | 'ramen' | 'cake' | 'salmon'

export interface Food {
  id: FoodId
  name: string
  /** coins for one */
  price: number
  /** how much each stat goes up when eaten */
  full: number
  energy: number
  love: number
}

/** the food catalogue, cheapest first (in Supabase: table `foods`) */
export const FOODS: Food[] = [
  { id: 'water', name: 'น้ำเปล่า', price: 3, full: 4, energy: 6, love: 0 },
  { id: 'grass', name: 'หญ้า', price: 4, full: 10, energy: 0, love: 0 },
  { id: 'rice', name: 'ข้าว', price: 10, full: 22, energy: 2, love: 0 },
  { id: 'cookie', name: 'คุกกี้', price: 12, full: 6, energy: 0, love: 10 },
  { id: 'ramen', name: 'ราเมง', price: 18, full: 26, energy: 6, love: 2 },
  { id: 'cake', name: 'เค้ก', price: 30, full: 30, energy: 0, love: 15 },
  { id: 'salmon', name: 'แซลม่อน', price: 40, full: 35, energy: 2, love: 4 },
]

export const food = (id: FoodId) => FOODS.find((f) => f.id === id) ?? FOODS[0]

/** each pet's favourite: eating it gives extra love */
export const FAVORITE: Record<CharId, FoodId> = {
  beni: 'cake',
  bb: 'cookie',
  capi: 'ramen',
  peachy: 'cake',
  benbo: 'salmon',
  fasol: 'salmon',
  ryu: 'ramen',
}
export const FAVORITE_BONUS = 6

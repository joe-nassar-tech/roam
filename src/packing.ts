export const items = ['Laptop', 'Flask', 'Camera', 'Headphones'] as const
export type Item = (typeof items)[number]
export const prices = { Day: 8900, Plus: 11900 } as const
export type Size = keyof typeof prices
export interface Loadout {
  size: Size
  packed: readonly Item[]
  rejected: Item | null
}

export const empty: Loadout = { size: 'Day', packed: [], rejected: null }

export const sharedBay = (item: Item) => item === 'Camera' || item === 'Headphones'
export const needsPlus = (packed: readonly Item[]) => packed.includes('Camera') && packed.includes('Headphones')

export function pack(state: Loadout, item: Item): Loadout {
  if (state.packed.includes(item)) return state
  const packed = [...state.packed, item]
  if (state.size === 'Day' && needsPlus(packed)) return { ...state, rejected: item }
  return { ...state, packed, rejected: null }
}

export function unpack(state: Loadout, item: Item): Loadout {
  if (!state.packed.includes(item)) return state
  return { ...state, packed: state.packed.filter(other => other !== item), rejected: null }
}

export function resize(state: Loadout, size: Size): Loadout {
  if (state.size === size || (size === 'Day' && needsPlus(state.packed))) return state
  return { ...state, size, rejected: null }
}

export const money = (cents: number) => '$' + (cents / 100).toLocaleString('en-US', {
  minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  maximumFractionDigits: 2,
})

export interface Line {
  size: Size
  packed: Item[]
  quantity: number
}

export const storageKey = 'roam.cart.v1'

export function readCart(): Line[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (!Array.isArray(stored)) return []
    return stored.filter((line): line is Line =>
      line && (line.size === 'Day' || line.size === 'Plus') &&
      Number.isSafeInteger(line.quantity) && line.quantity > 0 && line.quantity <= 99 &&
      Array.isArray(line.packed) && line.packed.every((item: Item) => items.includes(item)) &&
      line.packed.length === new Set(line.packed).size &&
      (line.size === 'Plus' || !needsPlus(line.packed)))
  } catch {
    return []
  }
}

export function addLine(cart: Line[], { size, packed }: Loadout): Line[] {
  const same = cart.find(line => line.size === size && line.quantity < 99 &&
    line.packed.length === packed.length && line.packed.every(item => packed.includes(item)))
  if (same) return cart.map(line => line === same ? { ...line, quantity: line.quantity + 1 } : line)
  return [...cart, { size, packed: [...packed], quantity: 1 }]
}

export function editLine(cart: Line[], index: number, quantity: number): Line[] {
  if (!Number.isInteger(quantity) || quantity > 99 || quantity < 0) return cart
  if (quantity === 0) return cart.filter((_, i) => i !== index)
  return cart.map((line, i) => index === i ? { ...line, quantity } : line)
}

export const total = (cart: Line[]) =>
  cart.reduce((sum, line) => sum + prices[line.size] * line.quantity, 0)

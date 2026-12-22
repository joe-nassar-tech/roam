import { describe, expect, it } from 'vitest'
import { addLine, editLine, empty, items, money, needsPlus, pack, resize, sharedBay, total, unpack } from '../src/packing'
import type { Item } from '../src/packing'

function orders(rest: readonly Item[]): Item[][] {
  if (!rest.length) return [[]]
  return rest.flatMap(item => orders(rest.filter(other => other !== item)).map(order => [item, ...order]))
}

describe('Sample packing guide', () => {
  for (const order of orders(items)) {
    it('handles ' + order.join(' → ') + ' on both sizes', () => {
      let day = empty
      let plus = resize(empty, 'Plus')
      const conflict = order.filter(sharedBay)[1]
      for (const item of order) {
        const before = day
        day = pack(day, item)
        plus = pack(plus, item)
        expect(needsPlus(day.packed)).toBe(false)
        expect(pack(plus, item)).toBe(plus)
        if (item === conflict) {
          expect(day.rejected).toBe(item)
          expect(day.packed).toBe(before.packed)
          expect(pack(resize(day, 'Plus'), item)).toEqual(plus)
          const other = order.filter(sharedBay)[0]
          expect(pack(unpack(day, other), item).packed).toContain(item)
        } else {
          expect(day.rejected).toBeNull()
          expect(day.packed).toContain(item)
        }
      }
      expect(day.packed).toHaveLength(3)
      expect(plus.packed).toEqual(order)
      expect(resize(plus, 'Day')).toBe(plus)
      for (const item of items) {
        const smaller = resize(unpack(plus, item), 'Day')
        expect(smaller.size).toBe(sharedBay(item) ? 'Day' : 'Plus')
        expect(smaller.packed).toEqual(order.filter(other => other !== item))
      }
      expect(items.reduce(unpack, day)).toEqual(empty)
    })
  }
})

it('prices only packs and retains distinct sample lists and quantities in the cart', () => {
  const day = pack(pack(empty, 'Laptop'), 'Camera')
  const cart = addLine(addLine(addLine([], day), { ...day, packed: [...day.packed].reverse() }), empty)
  expect(cart.map(line => line.quantity)).toEqual([2, 1])
  const withPlus = addLine(cart, resize(day, 'Plus'))
  expect(total(withPlus)).toBe(38600)
  expect(editLine(withPlus, 0, 100)).toBe(withPlus)
  expect(money(total(editLine(editLine(withPlus, 0, 1), 1, 0)))).toBe('$208')
  expect(withPlus[2].packed).toEqual(day.packed)
  expect(withPlus[2].packed).not.toBe(day.packed)
})

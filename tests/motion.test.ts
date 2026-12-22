import { describe, expect, it } from 'vitest'
import { items } from '../src/packing'
import { duration, makeTake, opening } from '../src/score'
import type { Pose } from '../src/score'
import { layout, overOpening } from '../src/layout'
import { sizeGain, slots } from '../src/slots'

function clean(pose: Pose) {
  return JSON.parse(JSON.stringify(pose, (key, value) => key === '_gsap' ? undefined : value))
}

describe('director', () => {
  it('resets every visible track and preserves the count through rejection', () => {
    const pose = opening()
    const s = makeTake(pose)
    expect(s.tl.duration()).toBeCloseTo(duration, 4)
    expect(s.loadAt(3.9).packed).toHaveLength(3)
    expect(s.loadAt(6.1).packed).toHaveLength(3)
    expect(s.loadAt(6.1).rejected).toBe('Headphones')
    expect(s.loadAt(7.1).size).toBe('Plus')
    expect(s.loadAt(7.1).packed).toHaveLength(3)
    expect(s.loadAt(9.5).packed).toEqual(items)
    s.tl.time(5.23, true)
    expect(pose.bag.pressure).toBeCloseTo(-1.6)
    s.tl.time(8.29, true)
    expect(pose.bag.glow).toBeGreaterThan(0.9)
    s.tl.time(duration, true)
    expect(clean(pose)).toEqual(clean(opening()))
    expect(s.loadAt(duration).packed).toHaveLength(0)
    s.stop()
  })
  it('samples identical motion on consecutive replays and different frame rates', () => {
    const takes = [12, 30, 60].map(rate => {
      const s = makeTake(opening())
      const samples = []
      for (let i = 0; i <= rate * duration; i++) {
        s.tl.time(i / rate, true)
        if (i % (rate / 2) === 0) samples.push(clean(s.pose))
      }
      s.stop()
      return samples
    })
    expect(takes[0]).toEqual(takes[1])
    expect(takes[1]).toEqual(takes[2])
  })
})

it('keeps the padded bays separated and the flask outside both', () => {
  for (const size of ['Day', 'Plus'] as const) {
    const bay = slots[size]
    const halfWidth = size === 'Plus' ? 0.967 * (1 + sizeGain.x) : 0.967
    expect(bay.Laptop[0] - 0.763).toBeGreaterThan(-halfWidth)
    expect(bay.Flask[0] + 0.271).toBeLessThan(halfWidth)
    expect(bay.Headphones[0] + 0.611).toBeLessThan(bay.Flask[0] - 0.271)
    expect(bay.Camera[0] + 0.491).toBeLessThan(bay.Flask[0] - 0.271)
    expect(bay.Laptop[2] + 0.068).toBeLessThan(bay.Camera[2] - 0.196)
    expect(bay.Laptop[2] + 0.068).toBeLessThan(bay.Headphones[2] - 0.238)
  }
  expect(slots.Plus.Camera[1] + 0.315).toBeLessThan(slots.Plus.Headphones[1] - 0.444)
})

it('distinguishes a release on the tray from one at the raised rim', () => {
  for (const [w,h] of [[390,844], [1440,900], [800,720]]) {
    const frame = layout(w,h,false)
    for (const item of items) expect(overOpening(frame, frame.homes[item], 0)).toBe(false)
    expect(overOpening(frame, {x:frame.cx, y:frame.floor - frame.packHeight * 0.65}, 0)).toBe(true)
  }
})

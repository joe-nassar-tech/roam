import { gsap } from 'gsap'
import { empty, items, pack, resize, unpack } from './packing'
import type { Item, Loadout } from './packing'

export const duration = 12
export const seed = 0x2a71

export function randomStream(initial: number) {
  let n = initial >>> 0
  return () => {
    n = (1664525 * n + 1013904223) >>> 0
    return n / 4294967296
  }
}

function itemTrack() {
  return { travel: 0, pop: 0, follow: 0, drag: 0, x: 0, y: 0, hover: 0, twist: 0 }
}

export function opening() {
  const random = randomStream(seed)
  const gear = { Laptop: itemTrack(), Flask: itemTrack(), Camera: itemTrack(), Headphones: itemTrack() }
  for (const item of items) gear[item].twist = (random() - 0.5) * 0.19
  return {
    gear,
    bag: { open: 0, view: 0, plus: 0, scan: 0, seam: 0, pressure: 0, glow: 0, zip: 0, reveal: 0 },
    pointer: { x: 204, y: 645, press: 0, alpha: 1 },
    question: { visible: 0, count: 0 },
  }
}

export type Pose = ReturnType<typeof opening>
export type Sound = 'zip' | 'brush' | 'land' | 'pop' | 'tap' | 'stretch' | 'chime' | 'scan'
export interface Cue { time: number; sound: Sound; volume: number }
export interface Mark { time: number; load: Loadout }
export class Score {
  tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } })
  cues: Cue[] = []
  marks: Mark[] = []
  constructor(readonly pose: Pose) {}
  sound(time: number, sound: Sound, volume = 1) {
    this.cues.push({ time, sound, volume })
  }
  mark(time: number, load: Loadout) {
    this.marks.push({ time, load })
  }
  loadAt(time: number) {
    let load = empty
    for (const mark of this.marks) if (mark.time <= time) load = mark.load
    return load
  }
  stop() {
    this.tl.kill()
    this.tl.clear()
  }
}

const swing = gsap.parseEase('back.out(0.75)')
const hinge = (t: number) => swing(t * t * (2 - t))

export function lid(s: Score, at: number, open: boolean, duration = 0.54) {
  const { bag } = s.pose
  const value = open ? 1 : 0
  s.tl.to(bag, { open: value, duration, ease: open ? hinge : 'power2.inOut' }, at)
    .to(bag, { view: value, duration: duration * 1.06, ease: open ? 'power1.out' : 'sine.inOut' }, at)
    .to(bag, { zip: open ? 1 : -1, duration: duration * 0.68 }, at)
    .to(bag, { zip: open ? -0.34 : 0.37, duration: duration * 0.26 }, at + duration * 0.68)
    .to(bag, { zip: 0, duration: duration * 0.28 }, at + duration * 0.94)
  s.sound(at + (open ? 0 : duration * 0.42), 'zip', open ? 0.72 : 0.56)
}

export function settle(s: Score, at: number) {
  const { bag } = s.pose
  s.tl.to(bag, { pressure: 1, duration: 0.085, ease: 'power2.out' }, at)
    .to(bag, { pressure: -0.26, duration: 0.12 }, at + 0.085)
    .to(bag, { pressure: 0.09, duration: 0.095 }, at + 0.205)
    .to(bag, { pressure: 0, duration: 0.11 }, at + 0.30)
  s.sound(at, 'land')
}

// Travel is a path parameter. 0 is the tray, .43 clears the rim,
// .57 finishes the turn above the slot and 1 is the local packed pose.
export function insert(s: Score, item: Item, at: number, duration: number, reject = false) {
  const { bag, gear } = s.pose
  const track = gear[item]
  s.tl.to(track, { travel: 0.43, duration: duration * 0.52, ease: 'power1.inOut' }, at)
    .to(track, { travel: 0.57, duration: duration * 0.16, ease: 'sine.inOut' }, at + duration * 0.52)
    .to(track, { travel: reject ? 0.712 : 1, duration: duration * 0.32, ease: 'power1.in' }, at + duration * 0.68)
    .set(track, { drag: 0, x: 0, y: 0 }, at + duration * 0.6)
    .to(bag, { seam: 1, duration: duration * 0.14 }, at + duration * 0.27)
    .to(bag, { seam: 0, duration: duration * 0.18 }, at + duration * 0.74)
  s.sound(at, 'brush')
  if (!reject) settle(s, at + duration)
}

export function rejectItem(s: Score, item: Item, at: number) {
  const { bag, gear } = s.pose
  const track = gear[item]
  s.tl.to(bag, { pressure: -1.6, duration: 0.2, ease: 'power2.out' }, at)
    .to(track, { travel: 0.785, duration: 0.18, ease: 'sine.out' }, at)
    .to(bag, { pressure: 1.6, duration: 0.09, ease: 'power3.out' }, at + 0.43)
    .to(bag, { pressure: 0, duration: 0.38, ease: 'back.out(2.1)' }, at + 0.52)
    .to(track, { travel: 0.43, duration: 0.165, ease: 'power3.out' }, at + 0.43)
    .to(track, { pop: 1, duration: 0.195, ease: 'power1.out' }, at + 0.43)
    .to(track, { travel: 0, duration: 0.271, ease: 'sine.out' }, at + 0.603)
    .to(track, { travel: 0.01, duration: 0.084, ease: 'power2.out' }, at + 0.874)
    .to(track, { travel: 0, duration: 0.126, ease: 'sine.inOut' }, at + 0.958)
    .to(track, { pop: 0, duration: 0.52, ease: 'back.out(1.7)' }, at + 0.622)
  s.sound(at + 0.43, 'pop')
  s.sound(at + 0.874, 'land', 0.38)
}

export function extract(s: Score, item: Item, at: number, duration: number) {
  const track = s.pose.gear[item]
  s.tl.to(track, { travel: 0.57, duration: duration * 0.42, ease: 'power2.out' }, at)
    .to(track, { travel: 0.43, duration: duration * 0.12, ease: 'sine.inOut' }, at + duration * 0.42)
    .to(track, { travel: 0, duration: duration * 0.46, ease: 'power1.inOut' }, at + duration * 0.54)
  s.sound(at + duration * 0.14, 'brush', 0.74)
}

export function expand(s: Score, at: number, plus: boolean) {
  s.tl.to(s.pose.bag, { plus: plus ? 1 : 0, duration: 0.66, ease: 'back.inOut(1.15)' }, at)
  s.sound(at + 0.08, 'stretch', 0.72)
}

export function scan(s: Score, at: number, on: boolean, duration = 0.27) {
  s.tl.to(s.pose.bag, { scan: on ? 1 : 0, duration, ease: 'sine.inOut' }, at)
  if (on) s.sound(at, 'scan', 0.48)
}

export function glow(s: Score, at: number) {
  s.tl.to(s.pose.bag, { glow: 1, duration: 0.18 }, at)
    .to(s.pose.bag, { glow: 0, duration: 0.59 }, at + 0.18)
  s.sound(at, 'chime', 0.65)
}

function pointAt(s: Score, item: Item, at: number, flight: number) {
  const { pointer, gear } = s.pose
  s.tl.to(gear[item], { follow: 1, duration: 0.24 }, at - 0.24)
    .to(pointer, { press: 1, duration: 0.105 }, at - 0.09)
    .to(pointer, { x: 349, y: 371, duration: flight * 0.56 }, at)
    .to(gear[item], { follow: 0, duration: 0.16 }, at + flight * 0.55)
    .to(pointer, { press: 0, duration: 0.11 }, at + flight * 0.55)
}

/** All movement, pointer, feedback and sound cues share one seekable clock. */
export function makeTake(pose: Pose) {
  const s = new Score(pose)
  const { pointer, question } = pose
  const { tl } = s
  let load = empty

  lid(s, 0.33, true, 0.63)
  for (const [item, start, flight] of [
    ['Laptop', 0.29, 1.36],
    ['Flask', 1.86, 0.79],
    ['Camera', 2.82, 0.81],
    ['Headphones', 4.07, 0.86],
  ] as const) {
    pointAt(s, item, start, flight)
    load = pack(load, item)
    insert(s, item, start, flight, !!load.rejected)
    if (load.rejected) rejectItem(s, item, start + flight)
    s.mark(start + flight + (load.rejected ? 0.63 : 0), load)
  }
  scan(s, 2.73, true, 0.24)
  scan(s, 3.91, false, 0.25)
  tl.to(pointer, { x: 252, y: 332, duration: 0.32 }, 4.75)
    .to(pointer, { x: 404, y: 472, duration: 0.25, ease: 'back.out(1.7)' }, 5.46)
    .to(question, { visible: 1, duration: 0.205, ease: 'back.out(1.5)' }, 5.8)
    .to(pointer, { x: 339, y: 598, duration: 0.46 }, 5.94)
    .to(pointer, { press: 1, duration: 0.085 }, 6.39)
    .to(pointer, { press: 0, duration: 0.12 }, 6.49)
    .to(question, { visible: 0, duration: 0.2 }, 6.53)
    .to(pointer, { x: 403, y: 611, alpha: 0, duration: 0.44 }, 6.65)
  s.sound(6.47, 'tap')
  load = resize(load, 'Plus')
  s.mark(6.48, load)
  expand(s, 6.48, true)
  insert(s, 'Headphones', 7.01, 1.07)
  scan(s, 7.55, true)
  load = pack(load, 'Headphones')
  s.mark(8.08, load)
  glow(s, 8.09)
  scan(s, 8.93, false, 0.37)
  lid(s, 9.05, false, 0.57)
  tl.to(pose.bag, { reveal: 1, duration: 0.89, ease: 'sine.inOut' }, 7.48)
    .to(pose.bag, { reveal: 0, duration: 0.63, ease: 'sine.inOut' }, 10.04)
    .to(question, { count: 1, duration: 0.25, ease: 'back.out(1.2)' }, 9.24)
    .to(question, { count: 0, duration: 0.21 }, 10.26)

  lid(s, 10.19, true, 0.34)
  const rewind: Item[] = ['Headphones', 'Flask', 'Camera', 'Laptop']
  for (const [index, item] of rewind.entries()) {
    const time = 10.36 + index * 0.19
    extract(s, item, time, 0.79)
    load = unpack(load, item)
    s.mark(time, load)
  }
  expand(s, 11.28, false)
  lid(s, 11.48, false, 0.42)
  tl.set(pointer, { x: 204, y: 645 }, 11.57)
    .to(pointer, { alpha: 1, duration: 0.24 }, 11.76)
  s.mark(duration, empty)
  return s
}

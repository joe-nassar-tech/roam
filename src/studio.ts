import { gsap } from 'gsap'
import { Soundtrack } from './audio'
import { overOpening } from './layout'
import type { Layout, Point } from './layout'
import { empty, items, needsPlus, pack, resize, unpack } from './packing'
import type { Item, Loadout, Size } from './packing'
import { duration, expand, extract, glow, insert, lid, makeTake, opening, rejectItem, scan, Score } from './score'
import type { Pose } from './score'

interface View {
  load: Loadout
  current: Item | null
  busy: boolean
  playing: boolean
  ready: boolean
  fallback: boolean
  muted: boolean
  xray: boolean
  blocked: boolean
  pendingSize: Size | null
}
interface Drag {
  item: Item
  start: Point
  moved: boolean
  near: boolean
}

export interface Renderer {
  draw: () => void
  pick: (point: Point) => Item | null
  stats: () => unknown
}

const initial: View = {
  load: empty, current: null, busy: false, playing: false, ready: false,
  fallback: false, muted: false, xray: false, blocked: false, pendingSize: null,
}

/**
 * React subscribes only to discrete state changes. The scene, pointer and
 * captions sample the same mutable pose between those commits.
 */
export class Studio {
  pose = opening()
  audio = new Soundtrack()
  renderer?: Renderer
  layout!: Layout
  overlay?: (pose: Pose, anchor: Point) => void
  anchor = { x: 0, y: 0 }
  private view: View = initial
  private listeners = new Set<() => void>()
  private frame = 0
  private score?: Score
  private preview?: Score
  private drag?: Drag
  private earlyPlay = false
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  constructor(readonly reel: boolean) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  snapshot = () => this.view
  private update(change: Partial<View>) {
    this.view = { ...this.view, ...change }
    for (const listener of this.listeners) listener()
  }
  private get instant() {
    return this.view.fallback || this.reduced.matches
  }
  refresh = () => {
    this.renderer?.draw()
    this.overlay?.(this.pose, this.anchor)
  }
  ready(fallback = false) {
    this.update({ ready: true, fallback })
    if (this.earlyPlay) this.play()
  }

  private stop() {
    cancelAnimationFrame(this.frame)
    this.audio.stop()
    this.preview?.stop()
    this.score?.stop()
    this.preview = this.score = undefined
    this.drag = undefined
    for (const track of Object.values(this.pose.gear)) gsap.killTweensOf(track)
    gsap.killTweensOf(this.pose.bag)
  }

  reset = () => {
    this.stop()
    this.earlyPlay = false
    this.pose = opening()
    const { ready, muted, fallback } = this.view
    this.update({ ...initial, ready, muted, fallback })
    this.refresh()
  }
  dispose() {
    this.stop()
    this.audio.dispose()
    this.listeners.clear()
  }
  toggleMute = () => {
    this.audio.unlock()
    this.audio.mute(!this.view.muted)
    this.update({ muted: !this.view.muted })
  }

  private run(score: Score, finish: () => void) {
    this.score = score
    const startTime = performance.now()
    const length = score.tl.duration()
    const instant = !this.reel && this.instant
    if (!instant) this.audio.play(score.cues)

    const sample = (now: number) => {
      if (this.score !== score) return
      const t = instant ? length : Math.min(length, Math.max(0, (now - startTime) / 1000))
      score.tl.time(t, true)
      if (this.reel) {
        const load = score.loadAt(t)
        if (this.view.load !== load) this.update({ load })
      }
      this.refresh()
      if (t < length) this.frame = requestAnimationFrame(sample)
      else {
        score.stop()
        this.score = undefined
        finish()
      }
    }
    sample(startTime)
  }

  play = () => {
    if (!this.reel) return
    this.audio.unlock()
    if (!this.view.ready) {
      this.earlyPlay = true
      return
    }
    this.reset()
    this.update({ playing: true })
    this.run(makeTake(this.pose), this.reset)
  }

  /** Deterministic sampling for high-resolution recording on slower GPUs. */
  sampleTake(t: number) {
    if (!this.reel || !this.view.ready) throw new Error('Wait for the recording stage')
    if (!this.preview) {
      this.reset()
      this.preview = makeTake(this.pose)
      this.update({ playing: true })
    }
    this.preview.tl.time(Math.max(0, Math.min(t, duration)), true)
    const load = this.preview.loadAt(t)
    if (this.view.load !== load) this.update({ load })
    this.refresh()
  }

  private commit(load: Loadout) {
    const pending = this.view.pendingSize
    this.update({ load, current: null, busy: false, pendingSize: null })
    if (pending && pending !== load.size) this.chooseSize(pending)
  }
  private prepare(item: Item | null) {
    this.audio.unlock()
    this.update({ busy: true, current: item, blocked: false, load: { ...this.view.load, rejected: null } })
    for (const id of items) {
      const track = this.pose.gear[id]
      gsap.killTweensOf(track)
      track.hover = 0
    }
    return new Score(this.pose)
  }
  private insert(item: Item, dragged: boolean) {
    const next = pack(this.view.load, item)
    if (next === this.view.load) return
    const s = this.prepare(item)
    const flight = dragged ? 0.75 : 1.06
    const contact = flight + 0.02
    if (this.pose.bag.open < 0.98) lid(s, 0, true, dragged ? 0.35 : 0.49)
    else {
      s.tl.to(this.pose.bag, { open: 1, view: 1, duration: 0.18 }, 0)
    }
    insert(s, item, 0.02, flight, !!next.rejected)
    if (next.rejected) rejectItem(s, item, contact)
    if (next.packed.length === 4) glow(s, contact)
    lid(s, contact + (next.rejected ? 0.83 : 0.10), false, 0.42)
    this.run(s, () => this.commit(next))
  }
  toggleItem = (item: Item) => {
    if (this.reel || this.view.busy || this.drag) return
    if (!this.view.load.packed.includes(item)) {
      this.insert(item, false)
      return
    }
    const next = unpack(this.view.load, item)
    const s = this.prepare(item)
    lid(s, 0, true, 0.43)
    extract(s, item, 0.19, 1.02)
    lid(s, 0.85, false, 0.41)
    this.run(s, () => this.commit(next))
  }

  chooseSize = (size: Size) => {
    if (this.reel || this.drag) return
    if (this.view.busy) {
      this.update({ pendingSize: size })
      return
    }
    const { load } = this.view
    if (size === 'Day' && needsPlus(load.packed)) {
      this.update({ blocked: true })
      if (!this.view.xray) this.toggleXray()
      return
    }
    if (size === load.size) {
      if (this.view.blocked) this.update({ blocked: false })
      return
    }
    const next = resize(load, size)
    const retry = load.rejected
    const s = this.prepare(retry)
    this.update({ load: next })
    expand(s, 0, size === 'Plus')
    if (retry) {
      const result = pack(next, retry)
      lid(s, 0.32, true)
      insert(s, retry, 0.56, 1.03)
      if (!this.view.xray) scan(s, 1.15, true)
      if (result.packed.length === 4) glow(s, 1.59)
      if (!this.view.xray) scan(s, 2.29, false)
      lid(s, 2.34, false)
      this.run(s, () => this.commit(result))
    } else this.run(s, () => this.commit(next))
  }

  dismiss = () => this.update({ blocked: false, load: { ...this.view.load, rejected: null } })

  toggleXray = () => {
    if (this.reel || this.drag || (this.view.busy && this.score?.tl.getTweensOf(this.pose.bag)
      .some(tween => 'scan' in tween.vars))) return
    this.audio.unlock()
    const xray = !this.view.xray
    this.update({ xray })
    this.audio.effect('scan')
    gsap.to(this.pose.bag, { scan: xray ? 1 : 0, duration: this.instant ? 0 : 0.32,
      ease: 'sine.inOut', overwrite: 'auto', onUpdate: this.refresh })
  }

  tapBag = (point: Point) => {
    if (this.view.busy || this.drag || this.reel) return
    const picked = this.view.xray ? this.renderer?.pick(point) : null
    if (picked && this.view.load.packed.includes(picked)) this.toggleItem(picked)
    else this.toggleXray()
  }

  hover(item: Item, on: boolean) {
    if (this.view.busy || this.drag || this.instant || this.view.load.packed.includes(item)) return
    gsap.to(this.pose.gear[item], { hover: on ? 1 : 0, duration: 0.24, ease: 'power2.out',
      overwrite: 'auto', onUpdate: this.refresh })
  }
  begin(item: Item, point: Point) {
    if (this.view.busy || this.drag || this.view.load.packed.includes(item) || this.view.fallback) return false
    this.audio.unlock()
    this.drag = { item, start: point, moved: false, near: false }
    return true
  }
  move(point: Point) {
    const drag = this.drag
    if (!drag || this.view.busy) return
    const track = this.pose.gear[drag.item]
    if (!drag.moved && Math.hypot(point.x - drag.start.x, point.y - drag.start.y) < 6) return
    if (!drag.moved) {
      gsap.killTweensOf(track)
      track.hover = 0
      this.update({ current: drag.item, blocked: false, load: { ...this.view.load, rejected: null } })
      drag.moved = true
    }
    track.x = point.x
    track.y = point.y
    track.drag = 1
    const near = overOpening(this.layout, point, this.pose.bag.plus, true)
    if (near !== drag.near) {
      drag.near = near
      if (near) this.audio.effect('zip')
      const factor = near ? 1 : 0
      gsap.to(this.pose.bag, { open: factor, view: factor, seam: factor, duration: this.instant ? 0 : 0.38,
        ease: 'power2.out', overwrite: 'auto', onUpdate: this.refresh })
    }
    this.refresh()
  }
  end(point: Point, cancel = false) {
    const drag = this.drag
    if (!drag) return
    this.drag = undefined
    if (!drag.moved) {
      if (!cancel) this.toggleItem(drag.item)
      return
    }
    gsap.killTweensOf(this.pose.bag, 'open,view,seam')
    if (!cancel && overOpening(this.layout, point, this.pose.bag.plus)) {
      this.insert(drag.item, true)
    } else {
      const s = this.prepare(drag.item)
      s.tl.to(this.pose.gear[drag.item], { drag: 0, duration: 0.39, ease: 'back.out(1.35)' }, 0)
        .set(this.pose.gear[drag.item], { x: 0, y: 0 }, 0.39)
        .to(this.pose.bag, { open: 0, view: 0, seam: 0, duration: 0.36 }, 0)
      this.run(s, () => this.commit(this.view.load))
    }
  }
}

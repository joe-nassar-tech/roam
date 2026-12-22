import type { Item } from './packing'

export interface Point { x: number; y: number }
export interface Home extends Point {
  height: number
  label: Point
}

export interface Layout {
  width: number
  height: number
  unit: number
  mobile: boolean
  reel: boolean
  cx: number
  floor: number
  packHeight: number
  headline: number
  titleSize: number
  toolbar: number
  purchase: number
  homes: Record<Item, Home>
}

export function layout(width: number, height: number, reel: boolean): Layout {
  const cx = width / 2
  if (reel) {
    // The director works in a 540 × 960 stage, independent of the capture resolution.
    const unit = width / 540
    function prop(x: number, y: number, h: number): Home {
      return { x: x * unit, y: y * unit, height: h * unit, label: { x: 0, y: 0 } }
    }
    return {
      width, height, unit, reel, mobile: false, cx: 252 * unit,
      headline: 71 * unit, titleSize: 83 * unit,
      floor: 546 * unit, packHeight: 356 * unit,
      toolbar: 595 * unit, purchase: 0,
      homes: {
        Laptop: prop(156, 617, 99),
        Flask: prop(348, 624, 92),
        Camera: prop(156, 728, 65),
        Headphones: prop(348, 723, 81),
      },
    }
  }

  const mobile = width <= 720 || width < height * 0.86
  if (mobile) {
    const u = Math.min(width / 390, height / 844, 1.65)
    // The quantity of space reserved for controls has a fixed minimum.
    // Even a short phone gets a 50 px purchase row and a 44 px guide link.
    const purchase = height - Math.max(147, 158 * u, 99 + 59 * u)
    const tray = purchase - 149 * u + Math.max(0, 24 * (1 - u))
    const toolbar = tray - Math.max(70 * u, 37 * u + 30)
    const floor = toolbar - 37 * u
    const headline = Math.max(70, 72 * u)
    const packHeight = Math.min(floor - headline - 110 * u, width * 0.97)
    const cell = Math.min(width * 0.5 - 21 * u, 233 * u)
    function prop(col: number, row: number, h: number): Home {
      const label = { x: cx + col * (cell / 2 + 5 * u), y: tray + row * 83 * u }
      return { x: label.x - cell / 2 + 40 * u, y: label.y - 2 * u, height: h * u, label }
    }
    return {
      width, height, unit: u, reel, mobile, cx, headline, titleSize: 66 * u,
      floor, packHeight, toolbar, purchase,
      homes: {
        Laptop: prop(-1, 0, 63),
        Flask: prop(1, 0, 61),
        Camera: prop(-1, 1, 43),
        Headphones: prop(1, 1, 53),
      },
    }
  }

  const u = Math.max(0.85, Math.min(width / 1200, height / 900, 1.28))
  const purchase = height - Math.max(143 * u, 49 + 34 * u + Math.max(52, 58 * u))
  const toolbar = purchase - 54 * u
  const floor = toolbar - 50 * u
  const narrow = width < 955
  const headline = narrow ? 92 * u : Math.max(28 * u, Math.min(0.059 * height, 84 * u))
  const titleSize = Math.min(113 * u, height * 0.123, width * (narrow ? 0.108 : 0.102))
  const top = headline + titleSize + 56 * u
  const packHeight = Math.min(floor - top, width * 0.411, 590 * u)
  const margin = Math.min(width * 0.36, Math.max(278, packHeight * 0.945), 454 * u)
  const gap = Math.min(width * 0.328, Math.max(240, packHeight * 0.749), 364 * u)
  const factor = Math.min(packHeight, width * 0.37)
  function prop(x: number, y: number, h: number): Home {
    return { x, y, height: h, label: { x, y: y + h / 2 + 31 * u } }
  }
  const lower = floor - packHeight * 0.216
  // Leave a gap between the laptop label and the headphone hit area.
  const upper = Math.min(floor - packHeight * 0.781, lower - factor * 0.38 - 57 * u - 16)
  return {
    width, height, unit: u, reel, mobile, cx, headline, titleSize, floor, packHeight, toolbar, purchase,
    homes: {
      Laptop: prop(cx - margin, upper, factor * 0.446),
      Flask: prop(cx + margin, upper, factor * 0.424),
      Headphones: prop(cx - gap, lower - 4 * u, factor * 0.314),
      Camera: prop(cx + gap, lower + 9 * u, factor * 0.248),
    },
  }
}

// Accept drops over the projected mouth. The zone covers both the closed
// and the lifted pose so the camera cannot move the target out from under a finger.
export function overOpening(layout: Layout, p: Point, plus: number, approach = false) {
  const { floor, cx, packHeight: h } = layout
  const width = h * (0.355 + plus * 0.068) + (approach ? 0.14 * h : 0)
  const top = floor - h * (approach ? 1.21 : 1.06)
  const bottom = floor - h * (approach ? 0.29 : 0.445)
  return Math.abs(p.x - cx) <= width && p.y >= top && p.y <= bottom
}

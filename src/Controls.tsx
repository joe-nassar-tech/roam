import { useRef } from 'react'
import type { CSSProperties, PointerEvent } from 'react'
import { Check, Plus, RotateCcw, ScanLine, X } from 'lucide-react'
import { items } from './packing'
import type { Item } from './packing'
import type { Studio } from './studio'

function trayPoint(e: { clientX: number; clientY: number; currentTarget: HTMLElement }) {
  const rect = e.currentTarget.closest('main')!.getBoundingClientRect()
  return { x: e.clientX - rect.left, y: e.clientY - rect.top }
}

const ratios = { Laptop: 0.84, Flask: 0.56, Headphones: 1.08, Camera: 1.52 }
function Gear({ item, studio }: { item: Item; studio: Studio }) {
  const { load, current, busy, fallback } = studio.snapshot()
  const packed = load.packed.includes(item)
  const pointer = useRef<number | null>(null)
  const consumingClick = useRef(false)
  const { homes, unit, mobile } = studio.layout
  const { x, y, label, height } = homes[item]
  const isTile = mobile || fallback
  const top = y - height / 2 - 8
  const style: CSSProperties = isTile ? { left: label.x, top: label.y } : {
    left: x, top: packed ? label.y - 22 * unit : top,
    width: Math.max(112 * unit, ratios[item] * height + 12),
    height: packed ? 44 * unit : label.y - top + 22 * unit,
  }
  function down(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0) return
    consumingClick.current = false
    if (!studio.begin(item, trayPoint(e))) return
    pointer.current = e.pointerId
    consumingClick.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function end(e: PointerEvent<HTMLButtonElement>, cancel: boolean) {
    if (pointer.current !== e.pointerId) return
    pointer.current = null
    studio.end(trayPoint(e), cancel)
  }
  return <button
    style={style}
    data-item={item}
    aria-label={(packed ? 'Remove ' : 'Pack ') + item}
    aria-pressed={packed}
    aria-disabled={busy}
    className={'gear ' + (current === item ? 'moving' : '')}
    onPointerEnter={e => { if (e.pointerType !== 'touch') studio.hover(item, true) }}
    onPointerLeave={() => studio.hover(item, false)}
    onPointerDown={down}
    onPointerMove={e => { if (pointer.current === e.pointerId) studio.move(trayPoint(e)) }}
    onPointerUp={e => end(e, false)}
    onPointerCancel={e => end(e, true)}
    onLostPointerCapture={e => end(e, true)}
    onClick={e => {
      if (e.detail === 0 || !consumingClick.current) studio.toggleItem(item)
      consumingClick.current = false
    }}
    onContextMenu={e => e.preventDefault()}
  >
    <span className="gear-label">{packed ? <Check /> : <Plus />}{item}</span>
  </button>
}

export function Controls({ studio }: { studio: Studio }) {
  const { load, xray, blocked, fallback } = studio.snapshot()
  const { cx, floor, packHeight, toolbar } = studio.layout
  const count = load.packed.length
  const message = count + ' of 4 packed'
  return <>
    <div className="tray" role="group" aria-label="Packing list">
      {items.map(item => <Gear key={item} studio={studio} item={item} />)}
    </div>
    {!fallback && <div role="presentation" className="bag-zone"
      onClick={e => studio.tapBag(trayPoint(e))}
      style={{ left: cx, top: floor - packHeight, height: packHeight, width: packHeight * (load.size === 'Plus' ? 0.84 : 0.69) }} />}
    <div className="pack-tools" style={{ top: toolbar }}>
      <button className="x-ray glass" onClick={studio.toggleXray} aria-pressed={xray}>
        <ScanLine /> X-ray
      </button>
      <div className="progress" aria-live="polite" aria-atomic="true">
        <span>{message}</span>
        <div className="segments" aria-hidden="true">
          {items.map((id, i) => <i key={id} className={i < count ? 'filled' : ''} />)}
        </div>
      </div>
      <button className="reset glass" onClick={studio.reset}><RotateCcw /> Reset</button>
    </div>
    {fallback && xray && <div className="inside-text">
      <b>{load.size} · Inside the pack</b>
      <span>Sleeve · {load.packed.includes('Laptop') ? 'Laptop' : 'Empty'}</span>
      <span>Lane · {load.packed.includes('Flask') ? 'Flask' : 'Empty'}</span>
      <span>{load.size === 'Day' ? 'Shared bay' : 'Bays'} · {load.packed.filter(i => i === 'Headphones' || i === 'Camera').join(', ') || 'Empty'}</span>
    </div>}
    {(load.rejected || blocked) &&
      <div className="notice" role="status">
        {blocked ? <span>Remove the camera or headphones to switch to Day.</span> : <>
          <span>One pocket short.</span>
          <button className="try" onClick={() => studio.chooseSize('Plus')}>Try Plus</button>
        </>}
        <button className="icon" onClick={studio.dismiss} aria-label="Dismiss"><X /></button>
      </div>}
  </>
}

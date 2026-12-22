import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, Check, Info, Minus, Plus, ShoppingBag, Trash2, Volume2, VolumeX, X } from 'lucide-react'
import { addLine, editLine, money, needsPlus, prices, readCart, storageKey, total } from './packing'
import type { Line, Size } from './packing'
import type { Studio } from './studio'

type Sheet = 'cart' | 'guide' | 'review' | 'result'

function Dialog({ title, back, close, children }: {
  title: string; back?: () => void; close: () => void; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby="sheet-title" onCancel={close}
      onClick={e => { if (e.target === ref.current) close() }}>
      <div className="sheet">
        <header className="sheet-heading">
          {back && <button className="icon" aria-label="Back to cart" onClick={back}><ArrowLeft /></button>}
          <h2 id="sheet-title">{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}><X /></button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

function Summary({ lines, edit }: { lines: Line[]; edit?: (i: number, n: number) => void }) {
  return <>
    <ul className="line-items">
      {lines.map(({ size, quantity, packed }, i) => (
        <li key={size + packed.join('') + i}>
          <div className="line-price">
            <strong>Trail 02 · {size}</strong>
            <strong>{money(prices[size] * quantity)}</strong>
          </div>
          <div className="muted"><span className="swatch" />Tangerine · {money(prices[size])} each</div>
          <p className="load-list">
            <b>Packing list</b> {packed.length ? packed.join(', ') : 'Empty'}
          </p>
          {edit ? (
            <div className="edit-row">
              <div className="quantity">
                <button className="icon" aria-label={'Decrease ' + size + ' quantity'}
                  disabled={quantity === 1} onClick={() => edit(i, quantity - 1)}><Minus /></button>
                <output aria-label={size + ' quantity'}>{quantity}</output>
                <button className="icon" aria-label={'Increase ' + size + ' quantity'}
                  disabled={quantity >= 99} onClick={() => edit(i, quantity + 1)}><Plus /></button>
              </div>
              <button className="icon" onClick={() => edit(i, 0)} aria-label={'Remove ' + size + ' from cart'}><Trash2 /></button>
            </div>
          ) : <p>Quantity {quantity}</p>}
        </li>
      ))}
    </ul>
    <div className="line-price total" aria-live="polite"><span>Total</span><span>{money(total(lines))}</span></div>
    <p className="small muted">Only the backpack is included. Your packing list is for reference.</p>
  </>
}

function Guide() {
  return (
    <div className="guide-copy">
      <p>Try the four sample items in any order. Tap an item or drag it to the top of the pack. Tap a checkmark to take it out.</p>
      <h3>Day <span>{money(prices.Day)}</span></h3>
      <p>A laptop sleeve, a flask lane and one padded bay for the camera <b>or</b> headphones.</p>
      <h3>Plus <span>{money(prices.Plus)}</span></h3>
      <p>A wider, deeper pack with the same sleeve and flask lane, plus separate padded bays for the camera and headphones.</p>
      <p>Switch on X-ray to see the compartments and select packed items.</p>
      <p className="small muted">These sizes and items illustrate a sample loadout. Actual fit depends on item dimensions.</p>
    </div>
  )
}

const headings = {
  guide: 'Sample packing guide',
  cart: 'Your cart',
  review: 'Review demo order',
  result: 'Demo complete',
}

export function Shop({ studio }: { studio: Studio }) {
  const { load, pendingSize, muted, busy, current } = studio.snapshot()
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [cart, setCart] = useState<Line[]>(readCart)
  const [receipt, setReceipt] = useState<Line[]>([])
  const count = cart.reduce((sum, line) => sum + line.quantity, 0)
  const close = () => setSheet(null)
  function save(lines: Line[]) {
    setCart(lines)
    try { localStorage.setItem(storageKey, JSON.stringify(lines)) }
    catch { /* In private mode this visit still has a working cart. */ }
  }
  function add() {
    if (busy || current) return
    save(addLine(cart, load))
    setSheet('cart')
  }
  function finish() {
    setReceipt(cart)
    save([])
    setSheet('result')
  }

  return <>
    <div className="shop-tools">
      <button className="sound icon glass" onClick={studio.toggleMute}
        aria-label={muted ? 'Turn sound on' : 'Mute sound'} title={muted ? 'Sound on (M)' : 'Mute (M)'}>
        {muted ? <VolumeX /> : <Volume2 />}
      </button>
      <button className="cart glass" onClick={() => setSheet('cart')} aria-haspopup="dialog">
        <ShoppingBag aria-hidden="true" /> Cart <span>{count}</span>
      </button>
    </div>
    <div className="purchase">
      <section className="order-bar" aria-label="Choose your pack">
        <div className="product">
          <h2>Trail 02</h2>
          <span><i className="swatch" />Tangerine</span>
        </div>
        <div className="size-options" role="group" aria-label="Pack size">
          {(['Day', 'Plus'] as Size[]).map(size => {
            const blocked = size === 'Day' && needsPlus(load.packed)
            return <button key={size} onClick={() => studio.chooseSize(size)}
              className={pendingSize === size ? 'pending' : ''}
              aria-pressed={size === load.size}
              title={blocked ? 'Remove the camera or headphones to switch to Day' : size + ' · ' + money(prices[size])}>
              {size}
            </button>
          })}
        </div>
        <div className="price" aria-live="polite"><span className="sr-only">{load.size} pack </span>{money(prices[load.size])}</div>
        <button className="primary add-pack" onClick={add} disabled={busy || !!current}>
          Add pack <ArrowRight aria-hidden="true" />
        </button>
      </section>
      <div className="footnote">
        <button onClick={() => setSheet('guide')} aria-haspopup="dialog"><Info />Sample packing guide</button>
        <span>Actual fit depends on item dimensions.</span>
      </div>
    </div>
    {sheet && (
      <Dialog key={sheet} title={headings[sheet]} close={close} back={sheet === 'review' ? () => setSheet('cart') : undefined}>
        {sheet === 'guide' ? <Guide /> : sheet === 'result' ? <>
          <div className="done"><Check /> No payment taken. No order sent.</div>
          <Summary lines={receipt} />
          <button className="primary full" onClick={close}>Back to packing <ArrowRight /></button>
        </> : cart.length === 0 ? <>
          <p className="empty-cart">Your cart is empty.</p>
          <button className="primary full" onClick={close}>Back to packing <ArrowRight /></button>
        </> : <>
          <Summary lines={cart} edit={sheet === 'cart' ? (i, n) => save(editLine(cart, i, n)) : undefined} />
          {sheet === 'cart' ?
            <button className="primary full" onClick={() => setSheet('review')}>Review order <ArrowRight /></button> :
            <>
              <div className="demo-note">Demo only. No payment or shipment.</div>
              <button className="primary full" onClick={finish}>Complete demo <Check /></button>
            </>}
        </>}
      </Dialog>
    )}
  </>
}

import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { layout } from './layout'
import { Studio } from './studio'
import { Shop } from './Shop'
import { Signature } from './Signature'
import { Controls } from './Controls'
import { Reel } from './Reel'
import { Title, Wordmark } from './Identity'
import './styles.css'

const Scene = lazy(() => import('./Scene'))
const reel = new URLSearchParams(location.search).get('reel') === 'true'
const studio = new Studio(reel)
// Browser tests inspect the controller through this bridge, which is
// removed by Vite from production builds.
if (import.meta.env.DEV) Object.assign(window, { __roam: studio })
document.body.classList.toggle('recording', reel)

function App() {
  const stage = useRef<HTMLElement>(null)
  const [frame, setFrame] = useState(() => layout(window.innerWidth, window.innerHeight, reel))
  const view = useSyncExternalStore(studio.subscribe, studio.snapshot)
  studio.layout = frame
  const { mobile, unit, cx, headline, titleSize, floor, packHeight, purchase, toolbar } = frame
  useLayoutEffect(() => {
    const el = stage.current!
    function measure() {
      const { width, height } = el.getBoundingClientRect()
      setFrame(layout(width, height, reel))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => studio.refresh(), [frame])
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      const target = e.target instanceof Element ? e.target : document.activeElement
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey ||
        (target instanceof HTMLElement && target.isContentEditable) ||
        target?.closest('input, textarea, select, [role="textbox"]') ||
        document.querySelector('dialog[open]')) return
      const key = e.key.toLowerCase()
      if (key === 'm') studio.toggleMute()
      else if (key === 'escape') studio.reset()
      else if (!reel) return
      else if (key === 'r' || key === ' ') studio.play()
      else if (key === 'f') {
        if (document.fullscreenElement) void document.exitFullscreen()
        else void document.documentElement.requestFullscreen?.().catch(() => {})
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [])
  let hint = 'Drag or tap an item to pack it.'
  if (view.fallback) hint = 'Tap items to pack or remove them.'
  if (view.load.packed.length === 4) hint = 'Everything fits. Tap a check to unpack.'
  if (view.xray) {
    if (view.load.packed.length > 0) hint = 'Tap a packed item to take it out.'
    else hint = view.load.size === 'Day' ? 'One bay for the camera or headphones.' : 'Separate bays for camera and headphones.'
  }
  const css = {
    '--u': unit + 'px', '--cx': cx + 'px', '--headline': headline + 'px',
    '--title-size': titleSize + 'px', '--purchase': purchase + 'px',
    '--toolbar': toolbar + 'px', '--pack-height': packHeight + 'px',
    '--product-y': (floor - packHeight / 2) + 'px',
  } as CSSProperties
  const className = ['stage', reel ? 'reel' : 'store', mobile ? 'mobile' : '',
    view.playing ? 'playing' : '', view.ready ? 'ready' : 'loading',
    view.fallback ? 'fallback' : '', view.current && !view.busy ? 'dragging' : ''].join(' ')
  return (
    <main className={className} style={css} ref={stage} onClick={reel ? studio.play : undefined}
      aria-label={reel ? 'ROAM recording stage. Press R to play.' : 'ROAM packing guide'}>
      <Wordmark />
      <div className="heading">
        <Title />
        {!reel && !view.blocked && !view.load.rejected && <p>{hint}</p>}
      </div>

      {!view.ready || view.fallback ?
        <img className="poster" src="/images/02-roam.png" alt="Tangerine ROAM Trail 02 with the sample packing list" draggable="false" /> : null}
      {mobile && <div className="plates" aria-hidden="true">
        {Object.values(frame.homes).map(({ label }, i) =>
          <i key={i} style={{ top: label.y, left: label.x }} />)}
      </div>}
      {!view.fallback && <div className="scene" aria-hidden="true">
        <Suspense fallback={null}><Scene studio={studio} /></Suspense>
      </div>}
      {reel ? <Reel studio={studio} /> : <>
        <Controls studio={studio} />
        <Shop studio={studio} />
      </>}
    </main>
  )
}

createRoot(document.getElementById('root')!).render(reel ? <App /> : <div className="workspace"><App /><Signature /></div>)
if (import.meta.hot) import.meta.hot.dispose(() => studio.dispose())

import { useLayoutEffect, useRef } from 'react'
import type { Studio } from './studio'

export function Reel({ studio }: { studio: Studio }) {
  const pointer = useRef<HTMLDivElement>(null)
  const retry = useRef<HTMLDivElement>(null)
  const success = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    studio.overlay = (pose, point) => {
      const { alpha, press } = pose.pointer
      const { visible, count } = pose.question
      const scale = studio.layout.unit
      success.current!.style.top = (studio.layout.toolbar + 120 * scale * pose.bag.reveal) + 'px'
      const cursor = pointer.current!
      cursor.style.opacity = String(alpha)
      cursor.style.transform = 'translate3d(' + point.x + 'px,' + point.y + 'px,0) scale(' + (1 - press * 0.21) + ')'
      for (const [element, amount] of [[retry.current!, visible], [success.current!, count]] as const) {
        element.style.opacity = String(amount)
        element.style.transform = 'translate(-50%,-50%) translateY(' + (1 - amount) * 14 * scale +
          'px) scale(' + (0.89 + amount * 0.11) + ')'
      }
    }
    studio.refresh()
    return () => { studio.overlay = undefined }
  }, [studio])
  return <>
    <div className="reel-caption offer" ref={retry}>
      One pocket short.<span>Try Plus</span>
    </div>
    <div className="reel-caption result" ref={success}>
      <svg viewBox="0 0 24 24" fill="none"><path d="m4 12 5 5L20 6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
      4 of 4 packed
    </div>
    <div className="cursor" ref={pointer} aria-hidden="true">
      <svg viewBox="0 0 41 48" fill="white" stroke="#182129" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M3 4c-.3-1.5 1.1-2.2 2.3-1.4L36 25.2c1.5 1.2 1 2.9-.7 2.9l-12 .1 6.2 12.6q.6 1.5-.8 2.2l-5.2 2.5q-1.6.8-2.3-.9l-6-12.4-7.3 8.6Q6 43 5.8 40Z" />
      </svg>
    </div>
  </>
}

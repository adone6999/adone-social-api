import { useEffect, useRef, useState } from 'react'

// A soft ring that trails the mouse, and a dot that sits exactly on it. The
// ring grows over anything clickable and tightens on press. It is decoration
// only: the system cursor stays visible, the ring never intercepts clicks, and it
// does not exist at all on touch screens or for people who prefer reduced motion.

const INTERACTIVE = 'a, button, [role="button"], [role="tab"], summary, select, label, input[type="checkbox"], input[type="radio"]'
const TEXT_FIELD = 'input:not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]'

export function CursorFollower() {
  const [enabled, setEnabled] = useState(false)
  const ring = useRef<HTMLDivElement>(null)
  const dot = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setEnabled(fine.matches && !calm.matches)
    update()
    fine.addEventListener('change', update)
    calm.addEventListener('change', update)
    return () => {
      fine.removeEventListener('change', update)
      calm.removeEventListener('change', update)
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    const r = ring.current!
    const d = dot.current!
    const target = { x: -100, y: -100 }
    const pos = { x: -100, y: -100 }
    let frame = 0
    let visible = false

    const tick = () => {
      // Ease the ring toward the pointer; the dot is placed directly.
      pos.x += (target.x - pos.x) * 0.2
      pos.y += (target.y - pos.y) * 0.2
      r.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%)`
      frame = Math.abs(target.x - pos.x) + Math.abs(target.y - pos.y) > 0.1 ? requestAnimationFrame(tick) : 0
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      target.x = e.clientX
      target.y = e.clientY
      d.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`
      if (!visible) {
        // Appear where the pointer is, rather than sliding in from a corner.
        pos.x = target.x
        pos.y = target.y
        visible = true
        document.documentElement.dataset.cursor = 'on'
      }
      const el = e.target as Element | null
      const state = el?.closest(TEXT_FIELD) ? 'text' : el?.closest(INTERACTIVE) ? 'link' : 'idle'
      r.dataset.state = state
      d.dataset.state = state
      const dark = !!el?.closest('[data-surface="dark"]')
      r.dataset.dark = String(dark)
      d.dataset.dark = String(dark)
      if (!frame) frame = requestAnimationFrame(tick)
    }
    const onLeave = () => {
      visible = false
      delete document.documentElement.dataset.cursor
    }
    const onDown = () => (r.dataset.pressed = 'true')
    const onUp = () => delete r.dataset.pressed

    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('blur', onLeave)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('blur', onLeave)
      delete document.documentElement.dataset.cursor
    }
  }, [enabled])

  if (!enabled) return null
  return (
    <>
      <div ref={ring} aria-hidden="true" className="cursor-ring" />
      <div ref={dot} aria-hidden="true" className="cursor-dot" />
    </>
  )
}

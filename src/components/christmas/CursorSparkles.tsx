import { useEffect, useRef } from 'react'

interface P { x: number; y: number; vx: number; vy: number; life: number; hue: number }

/**
 * Sparkles that follow a mouse or pen. Skipped entirely on touch devices and for reduced motion, and the
 * animation loop only runs while particles are alive, so an idle page does no canvas work.
 */
export default function CursorSparkles() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const size = () => { canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0) }
    size()
    let parts: P[] = []
    let raf = 0
    const MAX = 60
    const tick = () => {
      ctx.clearRect(0, 0, innerWidth, innerHeight)
      parts = parts.filter((p) => p.life > 0)
      for (const p of parts) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.life -= 0.025
        ctx.globalAlpha = Math.max(p.life, 0)
        ctx.fillStyle = `hsl(${p.hue} 100% 75%)`
        const r = 1.5 + p.life * 3
        ctx.beginPath()
        ctx.moveTo(p.x, p.y - r * 1.8); ctx.quadraticCurveTo(p.x + r * 0.3, p.y - r * 0.3, p.x + r * 1.8, p.y)
        ctx.quadraticCurveTo(p.x + r * 0.3, p.y + r * 0.3, p.x, p.y + r * 1.8); ctx.quadraticCurveTo(p.x - r * 0.3, p.y + r * 0.3, p.x - r * 1.8, p.y)
        ctx.quadraticCurveTo(p.x - r * 0.3, p.y - r * 0.3, p.x, p.y - r * 1.8); ctx.fill()
      }
      raf = parts.length ? requestAnimationFrame(tick) : 0
      if (!parts.length) ctx.clearRect(0, 0, innerWidth, innerHeight)
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      for (let i = 0; i < 2 && parts.length < MAX; i++) parts.push({ x: e.clientX, y: e.clientY, vx: (Math.random() - 0.5) * 1.4, vy: -Math.random() * 0.8, life: 1, hue: [330, 50, 160, 200, 270][Math.floor(Math.random() * 5)] })
      if (!raf) raf = requestAnimationFrame(tick)
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('resize', size)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('resize', size); cancelAnimationFrame(raf) }
  }, [])
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[65] h-full w-full" />
}

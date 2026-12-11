import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'framer-motion'
import { RotateCcw, Undo2 } from 'lucide-react'

/** Small, real interactions: each one responds to the visitor, none is decoration only. */

const SURPRISES = [
  { emoji: '🧸', text: 'A cuddly bear: perfect for a ₹200–₹500 budget.' },
  { emoji: '🎧', text: 'Headphones: a classic Safe Choice for anyone who loves music.' },
  { emoji: '🍫', text: 'Artisan chocolates: a Creative Choice under ₹500.' },
  { emoji: '🌱', text: 'A tiny desk plant: an Unexpected Surprise that lasts.' },
  { emoji: '📓', text: 'A personalised notebook: thoughtful and under ₹500.' },
  { emoji: '🕯️', text: 'A cosy candle: warm, practical and easy to wrap.' },
]

function Card({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col rounded-3xl bg-white/90 p-5 shadow-soft">
      <h3 className="font-display text-2xl font-bold">{title}</h3>
      <p className="mb-3 text-sm font-bold text-plum/70">{hint}</p>
      <div className="grid flex-1 place-items-center">{children}</div>
    </div>
  )
}

function GiftToy({ color, surprise }: { color: string; surprise: (typeof SURPRISES)[number] }) {
  const [open, setOpen] = useState(false)
  return (
    <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={open ? `Gift opened: ${surprise.text}. Close it` : 'Open gift'}
      className="relative h-20 w-20 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bubblegum">
      <AnimatePresence>
        {open && <motion.span key="e" initial={{ y: 0, opacity: 0, scale: 0.4 }} animate={{ y: -52, opacity: 1, scale: 1.2 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 220, damping: 14 }} className="absolute left-1/2 top-4 -translate-x-1/2 text-4xl">{surprise.emoji}</motion.span>}
      </AnimatePresence>
      <div className="absolute bottom-0 h-14 w-full rounded-lg shadow-candy" style={{ background: color }}><div className="absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 bg-white/80" /></div>
      <motion.div animate={{ rotate: open ? -105 : 0, x: open ? -8 : 0 }} transition={{ type: 'spring', stiffness: 200, damping: 12 }} style={{ transformOrigin: '0% 100%', background: color, filter: 'brightness(1.12)' }} className="absolute top-[22%] h-7 w-full rounded-md">
        <div className="absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 bg-white/80" />
      </motion.div>
    </button>
  )
}

function Gifts() {
  const picks = useMemo(() => {
    const a = [...SURPRISES].sort(() => Math.random() - 0.5)
    return a.slice(0, 3)
  }, [])
  const [reshuffle, setReshuffle] = useState(0)
  return (
    <div className="w-full text-center" key={reshuffle}>
      <div className="flex justify-center gap-2 pt-10">
        {['#FF75A9', '#69D8B2', '#A88BFF'].map((c, i) => <GiftToy key={c} color={c} surprise={picks[(i + reshuffle) % picks.length]} />)}
      </div>
      <p className="mt-3 min-h-10 text-sm font-bold text-plum/80">Tap a gift to open it and see a gift idea.</p>
      <button type="button" onClick={() => setReshuffle((n) => n + 1)} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-lavender/20 px-4 text-sm font-bold hover:bg-lavender/30"><RotateCcw size={16} /> Shuffle ideas</button>
    </div>
  )
}

function SnowGlobe() {
  const [burst, setBurst] = useState(0)
  const [shakes, setShakes] = useState(0)
  const last = useRef({ x: 0, t: 0, dir: 0, flips: 0 })
  const flakes = useMemo(() => Array.from({ length: 34 }, (_, i) => ({ x: (i * 41) % 100, d: 2.5 + (i % 5) * 0.7, del: -(i % 9) * 0.6, dx: ((i % 7) - 3) * 6 })), [])
  // Counts quick direction reversals while dragging: that is what "shaking" means.
  const onDrag = (_: unknown, info: { point: { x: number } }) => {
    const l = last.current
    const now = performance.now()
    const dx = info.point.x - l.x
    const dir = Math.sign(dx)
    if (Math.abs(dx) > 6 && dir !== 0 && dir !== l.dir && now - l.t < 250) { l.flips += 1; if (l.flips >= 3) { l.flips = 0; setBurst((b) => b + 1); setShakes((s) => s + 1) } }
    if (Math.abs(dx) > 6) { l.dir = dir; l.t = now }
    l.x = info.point.x
  }
  return (
    <div className="text-center">
      <motion.div drag dragSnapToOrigin dragElastic={0.5} onDrag={onDrag} whileTap={{ scale: 1.04 }} className="relative mx-auto h-44 w-44 cursor-grab touch-none select-none active:cursor-grabbing" role="img" aria-label="Snow globe. Drag it side to side to shake it.">
        <div className="absolute inset-0 overflow-hidden rounded-full border-4 border-white/90 bg-gradient-to-b from-ice/50 to-lavender/40 shadow-soft">
          <div key={burst} className="absolute inset-0">
            {flakes.map((f, i) => <span key={i} className={`ss-flake ${burst ? 'ss-flake-burst' : ''} absolute -top-3 h-2 w-2 rounded-full bg-white`} style={{ left: `${f.x}%`, ['--dur' as string]: `${f.d}s`, ['--del' as string]: `${f.del}s`, ['--dx' as string]: `${f.dx}px` }} />)}
          </div>
          <svg viewBox="0 0 100 100" className="absolute inset-x-0 bottom-0" aria-hidden="true"><path d="M0 80 Q50 62 100 80 V100 H0Z" fill="#fff" /><path d="M50 78 L36 78 L50 40 L64 78Z" fill="#2E9E6B" /><circle cx="50" cy="38" r="3" fill="#FFCE58" /></svg>
        </div>
        <div className="absolute -bottom-3 left-1/2 h-6 w-28 -translate-x-1/2 rounded-xl bg-coral shadow-candy" />
      </motion.div>
      <p aria-live="polite" className="mt-5 text-sm font-bold text-plum/80">{shakes ? `You shook it ${shakes} time${shakes > 1 ? 's' : ''}! ❄️` : 'Drag it side to side to shake up a blizzard.'}</p>
    </div>
  )
}

const ORNAMENTS = [{ c: '#F45D62', n: 'red' }, { c: '#FFCE58', n: 'gold' }, { c: '#70CFFF', n: 'blue' }, { c: '#FF75A9', n: 'pink' }, { c: '#A88BFF', n: 'purple' }] as const

function DecorTree() {
  const [color, setColor] = useState<(typeof ORNAMENTS)[number]>(ORNAMENTS[0])
  const [placed, setPlaced] = useState<{ x: number; y: number; c: string }[]>([])
  const place = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 200
    const y = ((e.clientY - r.top) / r.height) * 240
    // The tree is a triangle apex (100,20) to base (20..180, 210): only accept points on it.
    const half = ((y - 20) / 190) * 80 + 6
    if (y < 28 || y > 212 || Math.abs(x - 100) > half) return
    setPlaced((p) => [...p.slice(-39), { x, y, c: color.c }])
  }
  return (
    <div className="w-full text-center">
      <svg viewBox="0 0 200 240" role="img" aria-label={`Christmas tree with ${placed.length} ornaments. Tap the tree to add one.`} onPointerDown={place} className="mx-auto h-52 w-44 cursor-crosshair touch-manipulation">
        <rect x="90" y="206" width="20" height="26" fill="#8B5A3C" />
        <path d="M100 20 L40 100 H80 L26 160 H76 L16 214 H184 L124 160 H174 L120 100 H160Z" fill="#2E9E6B" />
        <path d="M100 20 L60 80 L100 70Z" fill="#fff" opacity=".12" />
        <path d="M100 8 l4 9 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1z" fill="#FFCE58" className="animate-twinkle" />
        <AnimatePresence>
          {placed.map((o, i) => <motion.circle key={i} cx={o.x} cy={o.y} r="7" fill={o.c} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 12 }} stroke="#fff" strokeOpacity=".7" strokeWidth="1.5" />)}
        </AnimatePresence>
      </svg>
      <div className="flex flex-wrap items-center justify-center gap-2">
        {ORNAMENTS.map((o) => (
          <button key={o.n} type="button" aria-label={`${o.n} ornament`} aria-pressed={color.n === o.n} onClick={() => setColor(o)} className={`h-9 w-9 rounded-full border-4 ${color.n === o.n ? 'border-plum' : 'border-white'} shadow-soft`} style={{ background: o.c }} />
        ))}
        <button type="button" onClick={() => setPlaced((p) => p.slice(0, -1))} disabled={!placed.length} aria-label="Undo last ornament" className="grid h-9 w-9 place-items-center rounded-full bg-white shadow-soft disabled:opacity-40"><Undo2 size={16} /></button>
        <button type="button" onClick={() => setPlaced([])} disabled={!placed.length} aria-label="Clear tree" className="grid h-9 w-9 place-items-center rounded-full bg-white shadow-soft disabled:opacity-40"><RotateCcw size={16} /></button>
      </div>
    </div>
  )
}

function Ornament({ mx, my, ox, oy, color }: { mx: MotionValue<number>; my: MotionValue<number>; ox: number; oy: number; color: string }) {
  // Each bauble is pushed away from the cursor, with a spring so it swings back when the cursor leaves.
  const dx = useTransform([mx, my], ([x, y]: number[]) => { const d = Math.hypot(x - ox, y - oy); return d < 90 && d > 0 ? ((ox - x) / d) * (90 - d) * 0.8 : 0 })
  const dy = useTransform([mx, my], ([x, y]: number[]) => { const d = Math.hypot(x - ox, y - oy); return d < 90 && d > 0 ? ((oy - y) / d) * (90 - d) * 0.8 : 0 })
  const x = useSpring(dx, { stiffness: 160, damping: 10 })
  const y = useSpring(dy, { stiffness: 160, damping: 10 })
  return <motion.span style={{ x, y, left: ox - 14, top: oy - 14, background: color }} className="absolute h-7 w-7 rounded-full shadow-soft ring-2 ring-white/70" aria-hidden="true" />
}

function Ornaments() {
  const mx = useMotionValue(-999)
  const my = useMotionValue(-999)
  const items = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ x: 24 + (i % 7) * 42, y: 30 + Math.floor(i / 7) * 60 + (i % 2) * 14, c: ORNAMENTS[i % 5].c })), [])
  return (
    <div className="w-full text-center">
      <div className="relative mx-auto h-40 w-[310px] max-w-full touch-none rounded-2xl bg-gradient-to-b from-lavender/20 to-ice/20"
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); mx.set(e.clientX - r.left); my.set(e.clientY - r.top) }}
        onPointerLeave={() => { mx.set(-999); my.set(-999) }}>
        {items.map((o, i) => <Ornament key={i} mx={mx} my={my} ox={o.x} oy={o.y} color={o.c} />)}
      </div>
      <p className="mt-3 text-sm font-bold text-plum/80">Move your cursor or finger through the baubles.</p>
    </div>
  )
}

export default function Playground() {
  return (
    <section id="play" aria-labelledby="play-title" className="px-4 py-16">
      <div className="mx-auto max-w-6xl">
        <h2 id="play-title" className="text-center font-display text-4xl font-bold sm:text-5xl">Play in Santa&apos;s <span className="text-bubblegum">workshop</span></h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-lg font-bold text-plum/80">Open presents, shake a snow globe and decorate a tree while you wait for your match.</p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <Card title="Mystery gifts" hint="Click to open"><Gifts /></Card>
          <Card title="Snow globe" hint="Drag and shake"><SnowGlobe /></Card>
          <Card title="Decorate the tree" hint="Pick a colour, tap the tree"><DecorTree /></Card>
          <Card title="Bouncy baubles" hint="They dodge your cursor"><Ornaments /></Card>
        </div>
      </div>
    </section>
  )
}

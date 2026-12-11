import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { animate, motion, useMotionTemplate, useMotionValue, useMotionValueEvent, useTransform, type AnimationPlaybackControls, type MotionValue } from 'framer-motion'
import { FestiveButton } from '@/components/christmas/FestiveButton'
import { Sparkle, House, Tree, CandyCane } from './scene/parts'
import { SleighTeam } from './SleighTeam'
import { supports3d } from '@/lib/webgl'

const FlightScene = lazy(() => import('./three/FlightScene'))

/**
 * One continuous animated journey. A single stage is driven by one progress value (0..1) that advances on its own
 * like a video and can be paused or scrubbed. It drives every layer: sky colour, camera pan across the village, Santa's flight, gifts opening in the
 * workshop, the castle approach and the hand-off to the page. Every layer is a pure function of progress, so
 * pausing, scrubbing and replaying always keep the scene consistent. Autoplay stays on with reduced motion because the
 * visitor has a visible pause button; ambient loops (twinkle, smoke) are still switched off by CSS in that mode.
 */
const SCENES = [
  { at: 0, title: 'Candyland entrance', text: 'Snow drifts down and candy canes sprout along the path.' },
  { at: 0.17, title: "Santa's village", text: 'Chimneys puff, windows glow and the trees light up.' },
  { at: 0.34, title: "Santa's flight", text: 'Follow the sleigh through the clouds and the sparkles.' },
  { at: 0.5, title: "Santa's workshop", text: 'Presents pop up, open and reveal their surprises.' },
  { at: 0.68, title: 'The Christmas castle', text: 'A glowing castle waits at the end of the road.' },
  { at: 0.9, title: 'Enter Wonderland', text: 'Your Secret Santa adventure starts here.' },
] as const

const SKY_TOP = ['#2F8CFF', '#E8559A', '#14104A', '#7A2CA8', '#3A1D80', '#FFF1D6', '#FFF1D6']
const SKY_BOTTOM = ['#FFE6F1', '#FFE9C7', '#5B3A9E', '#FFB3A7', '#FF9CC2', '#FFF8EC', '#FFF8EC']
const STOPS = [0, 0.17, 0.34, 0.5, 0.68, 0.9, 1]

function Caption({ p, i }: { p: MotionValue<number>; i: number }) {
  const a = SCENES[i].at
  const b = SCENES[i + 1]?.at ?? 1
  const last = i === SCENES.length - 1
  const opacity = useTransform(p, [a, a + 0.035, b - 0.035, b], [i === 0 ? 1 : 0, 1, 1, i === SCENES.length - 1 ? 1 : 0])
  const y = useTransform(p, [a, a + 0.035, b - 0.035, b], [i === 0 ? 0 : 24, 0, 0, -24])
  return (
    <motion.div style={{ opacity, y }} className="pointer-events-none absolute inset-x-0 top-8 px-4 text-center sm:top-10">
      <p className={`font-display text-sm font-bold uppercase tracking-[0.25em] drop-shadow ${last ? 'text-plum' : 'text-white/90'}`}>Scene {i + 1} of {SCENES.length}</p>
      <h2 className={`font-display text-4xl font-bold sm:text-6xl ${last ? 'text-plum' : 'text-white drop-shadow-[0_3px_0_rgba(89,61,105,0.6)]'}`}>{SCENES[i].title}</h2>
      <p className={`mx-auto mt-2 max-w-xl text-lg font-bold ${last ? 'text-plum/80' : 'text-white drop-shadow-[0_2px_0_rgba(89,61,105,0.55)]'}`}>{SCENES[i].text}</p>
    </motion.div>
  )
}

const GIFTS = [
  { emoji: '🧸', body: '#FF75A9' }, { emoji: '🎧', body: '#69D8B2' }, { emoji: '📚', body: '#A88BFF' },
  { emoji: '🍫', body: '#FFCE58' }, { emoji: '🧣', body: '#F45D62' },
]

function GiftBox({ p, i, emoji, body }: { p: MotionValue<number>; i: number; emoji: string; body: string }) {
  const start = 0.51 + i * 0.015
  const pop = useTransform(p, [start, start + 0.05], [0, 1])
  const lid = useTransform(p, [0.59 + i * 0.012, 0.66 + i * 0.012], [0, -115])
  const reveal = useTransform(p, [0.6 + i * 0.012, 0.67 + i * 0.012], [0, -64])
  const revealO = useTransform(p, [0.6 + i * 0.012, 0.64 + i * 0.012], [0, 1])
  const out = useTransform(p, [0.66, 0.7], [1, 0])
  const opacity = useTransform([pop, out], ([a, b]: number[]) => Math.min(a, b))
  return (
    <motion.div style={{ scale: pop, opacity }} className="relative h-20 w-20 origin-bottom sm:h-28 sm:w-28">
      <motion.span style={{ y: reveal, opacity: revealO }} className="absolute left-1/2 top-2 -translate-x-1/2 text-4xl sm:text-5xl" aria-hidden="true">{emoji}</motion.span>
      <div className="absolute bottom-0 h-3/4 w-full rounded-lg shadow-soft" style={{ background: body }}>
        <div className="absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 bg-white/80" />
      </div>
      <motion.div style={{ rotate: lid, transformOrigin: '0% 100%' }} className="absolute top-[16%] h-1/4 w-full rounded-md" >
        <div className="h-full w-full rounded-md" style={{ background: body, filter: 'brightness(1.12)' }} />
        <div className="absolute inset-y-0 left-1/2 w-3 -translate-x-1/2 bg-white/80" />
      </motion.div>
    </motion.div>
  )
}

function Stage({ p, running }: { p: MotionValue<number>; running: boolean }) {
  const [three] = useState(supports3d)
  const [flightOn, setFlightOn] = useState(false)
  // Mount the 3D canvas once the story has been seen; it only renders frames while Santa is actually in flight.
  const [mounted, setMounted] = useState(false)
  useMotionValueEvent(p, 'change', (v) => setFlightOn(v > 0.32 && v < 0.53))
  useEffect(() => { if (running && three) setMounted(true) }, [running, three])
  const top = useTransform(p, STOPS, SKY_TOP)
  const bottom = useTransform(p, STOPS, SKY_BOTTOM)
  const background = useMotionTemplate`linear-gradient(to bottom, ${top}, ${bottom})`
  const stars = useTransform(p, [0.26, 0.36, 0.5, 0.62, 0.72, 0.84], [0, 1, 0.9, 0, 0.9, 0])
  const villageX = useTransform(p, [0.1, 0.42], ['20vw', '-110vw'])
  const villageO = useTransform(p, [0.08, 0.2, 0.28, 0.36], [0, 1, 1, 0])
  const path = useTransform(p, [0, 0.16, 0.26, 0.34], [0, 1, 1, 0])
  const sleighX = useTransform(p, [0.33, 0.52], ['-60vw', '115vw'])
  const sleighY = useTransform(p, [0.33, 0.42, 0.52], ['6vh', '-4vh', '4vh'])
  const sleighO = useTransform(p, [0.32, 0.35, 0.5, 0.53], [0, 1, 1, 0])
  const cloudX = useTransform(p, [0.3, 0.55], ['10vw', '-40vw'])
  const castleS = useTransform(p, [0.66, 0.9], [0.5, 1.15])
  const castleY = useTransform(p, [0.66, 0.9], ['14vh', '0vh'])
  const castleO = useTransform(p, [0.66, 0.74, 0.88, 0.95], [0, 1, 1, 0])
  const groundO = useTransform(p, [0.82, 0.9], [1, 0])
  const cta = useTransform(p, [0.93, 0.98], [0, 1])
  const ctaY = useTransform(p, [0.93, 0.98], [30, 0])
  const ctaPE = useTransform(cta, (v) => (v > 0.5 ? 'auto' : 'none'))
  const snowY = useTransform(p, [0, 1], ['0%', '-30%'])

  return (
    <motion.div style={{ background }} className="absolute inset-0 overflow-hidden">
      {/* stars */}
      <motion.div style={{ opacity: stars }} className="absolute inset-0" aria-hidden="true">
        {Array.from({ length: 28 }, (_, i) => (
          <span key={i} className="absolute animate-twinkle rounded-full bg-white" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 23) % 55}%`, width: 2 + (i % 3), height: 2 + (i % 3), animationDelay: `${(i % 7) * 0.3}s` }} />
        ))}
      </motion.div>
      {/* parallax snow */}
      <motion.div style={{ y: snowY }} className="absolute inset-x-0 top-0 h-[140%]" aria-hidden="true">
        {Array.from({ length: 36 }, (_, i) => (
          <span key={i} className="absolute rounded-full bg-white/80" style={{ left: `${(i * 29) % 100}%`, top: `${(i * 17) % 100}%`, width: 3 + (i % 4), height: 3 + (i % 4) }} />
        ))}
      </motion.div>
      {/* clouds */}
      <motion.div style={{ x: cloudX }} className="absolute left-0 top-[34%] w-[160vw]" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => <span key={i} className="absolute h-10 rounded-full bg-white/60 blur-[1px]" style={{ left: `${i * 36}vw`, top: i % 2 ? 40 : 0, width: 140 + i * 30 }} />)}
      </motion.div>

      {/* village the camera travels through */}
      <motion.div style={{ x: villageX, opacity: villageO }} className="absolute bottom-[14%] left-0 w-[230vw]" aria-hidden="true">
        <svg viewBox="0 0 1840 260" className="h-auto w-full">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <g key={i}>
              <House x={80 + i * 300} y={110} w={110} h={100} wall={['#FFD1E3', '#FFF1B8', '#C8F5E4', '#DCCEFF', '#FFD9B8', '#CDEEFF'][i]} roof={['#F45D62', '#69D8B2', '#A88BFF', '#FF75A9', '#70CFFF', '#FFCE58'][i]} delay={i * 0.3} />
              <circle className="ss-smoke" cx={80 + i * 300 + 78} cy={92} r="7" fill="#fff" style={{ animationDelay: `${i * 0.5}s` }} />
              <circle className="ss-smoke" cx={80 + i * 300 + 78} cy={92} r="6" fill="#fff" style={{ animationDelay: `${i * 0.5 + 1.4}s` }} />
              <Tree x={80 + i * 300 + 190} y={210} s={1.1} delay={i * 0.25} />
            </g>
          ))}
        </svg>
      </motion.div>

      {/* candy canes growing along the entrance path */}
      <motion.div style={{ scaleY: path, opacity: path }} className="absolute bottom-[12%] left-0 flex w-full origin-bottom justify-around px-6" aria-hidden="true">
        <svg viewBox="0 0 700 90" className="h-auto w-full max-w-4xl">
          {[0, 1, 2, 3, 4, 5].map((i) => <CandyCane key={i} x={60 + i * 115} y={86} s={1.5} />)}
          {[0, 1, 2, 3].map((i) => <Sparkle key={i} x={110 + i * 160} y={20 + (i % 2) * 14} delay={i * 0.2} />)}
        </svg>
      </motion.div>

      {/* Santa's flight: real 3D when the device supports it (scene progress drives the camera and sleigh), else the 2D illustration */}
      {three ? (
        mounted && <div className={`absolute inset-0 ${flightOn ? '' : 'invisible'}`} aria-hidden="true">
          <Suspense fallback={null}><FlightScene driver={{ kind: 'progress', p, from: 0.33, to: 0.52 }} active={flightOn && running} className="!absolute inset-0 h-full w-full" /></Suspense>
        </div>
      ) : (
        <motion.div style={{ x: sleighX, y: sleighY, opacity: sleighO }} className="absolute left-0 top-[30%] w-[clamp(300px,52vw,640px)]" aria-hidden="true">
          <SleighTeam />
        </motion.div>
      )}

      {/* workshop */}
      <div className="absolute inset-x-0 bottom-[16%] flex items-end justify-center gap-3 sm:gap-6" aria-hidden="true">
        {GIFTS.map((g, i) => <GiftBox key={i} p={p} i={i} emoji={g.emoji} body={g.body} />)}
      </div>

      {/* castle */}
      <motion.div style={{ scale: castleS, y: castleY, opacity: castleO }} className="absolute inset-x-0 bottom-[10%] mx-auto w-[min(86vw,560px)] origin-bottom" aria-hidden="true">
        <svg viewBox="0 0 400 300" className="h-auto w-full">
          <rect x="40" y="130" width="320" height="150" fill="#E9DDFF" />
          {[60, 170, 280].map((x, i) => (
            <g key={x}>
              <rect x={x} y={i === 1 ? 50 : 90} width="60" height={i === 1 ? 230 : 190} fill="#DCCEFF" />
              <path d={`M${x - 8} ${i === 1 ? 54 : 94} L${x + 30} ${i === 1 ? -10 : 30} L${x + 68} ${i === 1 ? 54 : 94}Z`} fill={['#FF75A9', '#F45D62', '#69D8B2'][i]} />
              <circle cx={x + 30} cy={i === 1 ? -12 : 28} r="5" fill="#FFCE58" />
              <rect className="ss-glow-window" x={x + 22} y={i === 1 ? 90 : 130} width="16" height="26" rx="8" fill="#FFE27A" style={{ animationDelay: `${i * 0.5}s` }} />
            </g>
          ))}
          <path d="M165 280 V215 Q200 170 235 215 V280Z" fill="#593D69" />
          <path d="M175 280 V220 Q200 185 225 220 V280Z" fill="#FFE27A" className="ss-glow-window" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <circle key={i} cx={52 + i * 42} cy="136" r="4" fill={['#FF75A9', '#FFCE58', '#69D8B2', '#70CFFF'][i % 4]} className="animate-twinkle" style={{ animationDelay: `${i * 0.2}s` }} />)}
        </svg>
      </motion.div>

      <motion.div style={{ opacity: groundO }} className="absolute inset-x-0 bottom-0 h-[16%] bg-gradient-to-t from-[#DCEBFF] to-[#DCEBFF]/50" aria-hidden="true" />

      {/* hand-off into the site */}
      <motion.div style={{ opacity: cta, y: ctaY, pointerEvents: ctaPE }} className="absolute inset-x-0 bottom-[22%] flex flex-wrap justify-center gap-3 px-4">
        <FestiveButton to="/company" variant="pink">Participant login</FestiveButton>
        <FestiveButton to="/admin" variant="mint">Admin login</FestiveButton>
      </motion.div>
    </motion.div>
  )
}

/** Seconds the whole film lasts. Scenes are ~6.5s each. */
const DURATION = 40

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`

function Controls({ p, playing, ended, onToggle, onReplay, onSeek }: { p: MotionValue<number>; playing: boolean; ended: boolean; onToggle: () => void; onReplay: () => void; onSeek: (v: number) => void }) {
  const range = useRef<HTMLInputElement>(null)
  const time = useRef<HTMLSpanElement>(null)
  // Updated imperatively so the 60fps progress never re-renders React.
  useMotionValueEvent(p, 'change', (v) => {
    if (range.current) range.current.value = String(v)
    if (time.current) time.current.textContent = `${fmt(v * DURATION)} / ${fmt(DURATION)}`
  })
  const btn = 'grid h-11 w-11 place-items-center rounded-full bg-white/90 text-plum shadow-soft transition hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bubblegum'
  return (
    <div className="absolute inset-x-3 bottom-3 z-10 flex items-center gap-3 rounded-full bg-white/80 px-3 py-1 backdrop-blur sm:inset-x-6">
      <button type="button" onClick={ended ? onReplay : onToggle} aria-label={ended ? 'Replay the story' : playing ? 'Pause the story' : 'Play the story'} className={btn}>
        {ended ? <RotateCcw size={20} /> : playing ? <Pause size={20} /> : <Play size={20} />}
      </button>
      <input ref={range} type="range" min={0} max={1} step={0.001} defaultValue={0} onInput={(e) => onSeek(Number(e.currentTarget.value))} aria-label="Story progress" className="h-2 flex-1 cursor-pointer accent-bubblegum" />
      <span ref={time} className="hidden w-24 text-right text-sm font-bold tabular-nums text-plum sm:block">0:00 / {fmt(DURATION)}</span>
    </div>
  )
}

/**
 * Plays by itself like a short film as soon as it is on screen. It pauses when scrolled away, can be paused,
 * replayed or scrubbed, and ends on the call-to-action. Progress is a single motion value, so every layer below
 * stays perfectly in sync no matter how the visitor seeks.
 */
export default function CinematicStory() {
  const ref = useRef<HTMLElement>(null)
  const p = useMotionValue(0)
  const anim = useRef<AnimationPlaybackControls | null>(null)
  const [playing, setPlaying] = useState(true)
  const [ended, setEnded] = useState(false)
  const [visible, setVisible] = useState(false)
  const [seek, setSeek] = useState(0) // bumped to restart playback from the current position
  const dots = useTransform(p, (v) => SCENES.reduce((n, s, i) => (v >= s.at ? i : n), 0))

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && e.intersectionRatio >= 0.35), { threshold: [0, 0.35, 0.6] })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    anim.current?.stop()
    if (!playing || !visible || p.get() >= 1) return
    anim.current = animate(p, 1, { duration: DURATION * (1 - p.get()), ease: 'linear', onComplete: () => { setEnded(true); setPlaying(false) } })
    return () => anim.current?.stop()
  }, [playing, visible, seek, p])

  const jump = (v: number) => { anim.current?.stop(); p.set(v); setEnded(v >= 1); setSeek((n) => n + 1) }
  const replay = () => { p.set(0); setEnded(false); setPlaying(true); setSeek((n) => n + 1) }

  return (
    <section ref={ref} aria-label="Christmas journey: an animated story from Candyland to the castle" className="relative h-[min(88vh,780px)] min-h-[540px] w-full overflow-hidden">
      <Stage p={p} running={visible} />
      {SCENES.map((_, i) => <Caption key={i} p={p} i={i} />)}
      <nav aria-label="Story scenes" className="absolute right-3 top-1/2 z-10 hidden -translate-y-1/2 flex-col gap-3 sm:flex">
        {SCENES.map((s, i) => <SceneDot key={s.title} active={dots} i={i} label={s.title} onClick={() => jump(s.at)} />)}
      </nav>
      <Controls p={p} playing={playing} ended={ended} onToggle={() => setPlaying((x) => !x)} onReplay={replay} onSeek={(v) => { setPlaying(true); jump(v) }} />
    </section>
  )
}

function SceneDot({ active, i, label, onClick }: { active: MotionValue<number>; i: number; label: string; onClick: () => void }) {
  const scale = useTransform(active, (a) => (a === i ? 1.5 : 1))
  const opacity = useTransform(active, (a) => (a === i ? 1 : 0.55))
  return (
    <button type="button" aria-label={`Go to scene ${i + 1}: ${label}`} onClick={onClick} className="grid h-8 w-8 place-items-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
      <motion.span style={{ scale, opacity }} className="h-3 w-3 rounded-full bg-white shadow" />
    </button>
  )
}

const ITEMS = [
  { e: '🎁', c: 'left-[3%] top-[16%] hidden sm:block', d: '0s', s: 'text-5xl', k: 'animate-float' },
  { e: '🍬', c: 'right-[5%] top-[10%]', d: '1.2s', s: 'text-4xl', k: 'ss-spin-slow' },
  { e: '🎀', c: 'left-[8%] bottom-[10%]', d: '2s', s: 'text-4xl', k: 'animate-float' },
  { e: '🍭', c: 'right-[3%] bottom-[16%]', d: '.6s', s: 'text-5xl', k: 'ss-spin-slow' },
  { e: '⭐', c: 'left-[46%] top-[4%] hidden lg:block', d: '1.6s', s: 'text-3xl', k: 'animate-twinkle' },
  { e: '🎁', c: 'left-[40%] bottom-[4%] hidden sm:block', d: '.9s', s: 'text-3xl', k: 'animate-float' },
]
/** Decorative layer: each item moves at its own speed to suggest depth. Hidden from assistive tech. */
export function FloatingGifts() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {ITEMS.map((i) => (
        <span key={i.c} className={`absolute ${i.k} ${i.c} ${i.s}`} style={{ animationDelay: i.d }}>
          {i.e}
        </span>
      ))}
    </div>
  )
}

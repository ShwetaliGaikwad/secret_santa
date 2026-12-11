import { Reindeer, SleighSanta, Sparkle } from './scene/parts'

/** Santa, sleigh, five reindeer and Rudolph, flying left-to-right with a sparkle trail. Shared by the fly-by and the scroll story. */
export function SleighTeam() {
  return (
    <svg viewBox="-220 100 940 280" aria-hidden="true" focusable="false" className="h-auto w-full overflow-visible">
      {/* magic trail: drawn in screen space, behind the sleigh */}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <Sparkle key={i} x={-20 - i * 24} y={236 + ((i * 37) % 70) - 30} s={1.1 - i * 0.09} delay={i * 0.12} fill={i % 2 ? '#FFF3A8' : '#FFFFFF'} />)}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => <circle key={i} cx={-10 - i * 20} cy={200 + ((i * 53) % 110)} r={3.2 - i * 0.2} fill="#fff" className="ss-trail" style={{ animationDelay: `${i * 0.15}s` }} />)}
      {/* mirrored so the team flies left-to-right */}
      <g transform="translate(720 0) scale(-1 1)">
        <path d="M470 252 Q330 214 240 188 Q150 158 78 128 M470 258 Q360 244 280 212 M470 262 Q400 252 330 236" fill="none" stroke="#FFCE58" strokeWidth="2.4" strokeLinecap="round" opacity=".9" />
        <Reindeer x={92} y={150} s={0.82} rudolph delay={0} />
        <Reindeer x={186} y={176} s={0.8} delay={0.18} />
        <Reindeer x={276} y={200} s={0.8} delay={0.36} />
        <Reindeer x={364} y={224} s={0.8} delay={0.12} />
        <Reindeer x={450} y={246} s={0.78} delay={0.3} />
        <SleighSanta x={580} y={290} s={1} />
      </g>
    </svg>
  )
}

import type { ReactNode } from 'react'

/**
 * Pivot convention: every animated part sits in `<g transform="translate(px py)">` with the
 * animated `<g className="ss-…">` inside it, drawn relative to (0,0). SVG transforms default to
 * origin (0,0) of that local space, so CSS rotations and scales pivot exactly on (px, py).
 */
const At = ({ x, y, s = 1, children }: { x: number; y: number; s?: number; children: ReactNode }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>
)

export function Sparkle({ x, y, s = 1, delay = 0, fill = '#FFF3A8' }: { x: number; y: number; s?: number; delay?: number; fill?: string }) {
  return (
    <At x={x} y={y} s={s}>
      <g className="ss-twinkle" style={{ animationDelay: `${delay}s` }}>
        <path d="M0 -12 Q2 -2 12 0 Q2 2 0 12 Q-2 2 -12 0 Q-2 -2 0 -12Z" fill={fill} />
      </g>
    </At>
  )
}

export function Gift({ x, y, s = 1, body, ribbon }: { x: number; y: number; s?: number; body: string; ribbon: string }) {
  return (
    <At x={x} y={y} s={s}>
      <rect x="-14" y="-24" width="28" height="24" rx="3" fill={body} />
      <rect x="-14" y="-24" width="28" height="7" rx="3" fill="#fff" opacity=".28" />
      <rect x="-3" y="-24" width="6" height="24" fill={ribbon} />
      <rect x="-14" y="-14" width="28" height="5" fill={ribbon} />
      <path d="M0 -24 Q-14 -40 -9 -26 Z M0 -24 Q14 -40 9 -26 Z" fill={ribbon} />
      <circle cx="0" cy="-25" r="3" fill={ribbon} />
    </At>
  )
}

export function CandyCane({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <At x={x} y={y} s={s}>
      <path d="M0 0 V-34 a11 11 0 0 1 22 0" fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" />
      <path d="M0 0 V-34 a11 11 0 0 1 22 0" fill="none" stroke="#F45D62" strokeWidth="8" strokeDasharray="5 7" />
    </At>
  )
}

export function Tree({ x, y, s = 1, delay = 0 }: { x: number; y: number; s?: number; delay?: number }) {
  const bulbs: [number, number, string][] = [[-14, -34, '#FF75A9'], [10, -44, '#FFCE58'], [-6, -66, '#70CFFF'], [14, -76, '#FF75A9'], [-12, -92, '#FFCE58'], [4, -22, '#A88BFF']]
  return (
    <At x={x} y={y} s={s}>
      <rect x="-5" y="-8" width="10" height="12" rx="2" fill="#8A5A3C" />
      <path d="M-34 -6 L0 -58 L34 -6 Z" fill="#3FBF8F" />
      <path d="M-28 -40 L0 -86 L28 -40 Z" fill="#4FD1A0" />
      <path d="M-20 -72 L0 -108 L20 -72 Z" fill="#69D8B2" />
      <path d="M-34 -6 L-18 -12 L-6 -6 L8 -12 L20 -6 L34 -6 L0 -58Z" fill="#fff" opacity=".22" />
      {bulbs.map(([bx, by, c], i) => (
        <circle key={i} cx={bx} cy={by} r="3.6" fill={c} className="ss-bulb" style={{ animationDelay: `${delay + i * 0.3}s` }} />
      ))}
      <Sparkle x={0} y={-114} s={0.9} delay={delay} fill="#FFE066" />
    </At>
  )
}

export function House({ x, y, w, h, wall, roof, delay = 0 }: { x: number; y: number; w: number; h: number; wall: string; roof: string; delay?: number }) {
  const lights = ['#FF75A9', '#FFCE58', '#69D8B2', '#70CFFF', '#A88BFF']
  const n = Math.max(4, Math.round(w / 14))
  return (
    <At x={x} y={y}>
      <rect x={w * 0.68} y={-h - 26} width="12" height="26" fill="#B2564E" />
      <rect x={w * 0.68 - 2} y={-h - 30} width="16" height="7" rx="3" fill="#fff" />
      <rect x="0" y={-h} width={w} height={h} rx="4" fill={wall} />
      <path d={`M-8 ${-h + 2} L${w / 2} ${-h - 40} L${w + 8} ${-h + 2} Z`} fill={roof} />
      <path d={`M-10 ${-h + 4} Q${w * 0.12} ${-h - 8} ${w * 0.3} ${-h + 2} Q${w * 0.5} ${-h - 14} ${w * 0.7} ${-h + 2} Q${w * 0.88} ${-h - 8} ${w + 10} ${-h + 4} L${w / 2} ${-h - 44} Z`} fill="#fff" />
      <rect x={w * 0.12} y={-h * 0.62} width={w * 0.24} height={h * 0.3} rx="3" fill="#FFE27A" className="ss-window" style={{ animationDelay: `${delay}s` }} />
      <rect x={w * 0.62} y={-h * 0.62} width={w * 0.24} height={h * 0.3} rx="3" fill="#FFE27A" className="ss-window" style={{ animationDelay: `${delay + 0.8}s` }} />
      <rect x={w * 0.42} y={-h * 0.44} width={w * 0.16} height={h * 0.44} rx="4" fill="#8A5A3C" />
      {Array.from({ length: n }, (_, i) => (
        <circle key={i} cx={4 + (i * (w - 8)) / (n - 1)} cy={-h + 6 + (i % 2) * 3} r="2.6" fill={lights[i % 5]} className="ss-bulb" style={{ animationDelay: `${delay + i * 0.22}s` }} />
      ))}
    </At>
  )
}

export function Snowman({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <At x={x} y={y} s={s}>
      <circle cx="0" cy="-16" r="18" fill="#fff" />
      <circle cx="0" cy="-44" r="13" fill="#fff" />
      <circle cx="-4" cy="-47" r="1.8" fill="#2b1b2b" /><circle cx="4" cy="-47" r="1.8" fill="#2b1b2b" />
      <path d="M0 -43 L11 -41 L0 -39 Z" fill="#FF8A3D" />
      <path d="M-14 -36 Q0 -30 14 -36 L14 -32 Q0 -26 -14 -32 Z" fill="#F45D62" />
      <rect x="-9" y="-62" width="18" height="10" rx="2" fill="#593D69" /><rect x="-13" y="-54" width="26" height="4" rx="2" fill="#593D69" />
      <circle cx="0" cy="-20" r="1.8" fill="#593D69" /><circle cx="0" cy="-12" r="1.8" fill="#593D69" />
    </At>
  )
}

interface ReindeerProps { x: number; y: number; s?: number; rudolph?: boolean; delay?: number }

/** Reindeer facing left. Legs are separate pivoting layers so the team gallops. */
export function Reindeer({ x, y, s = 1, rudolph = false, delay = 0 }: ReindeerProps) {
  const fur = '#B97A4F'
  const leg = (lx: number, cls: string) => (
    <At x={lx} y={14}>
      <g className={cls} style={{ animationDelay: `${delay}s` }}>
        <rect x="-4" y="0" width="8" height="32" rx="4" fill="#9A6240" />
        <rect x="-5" y="27" width="10" height="8" rx="3" fill="#5B3A29" />
      </g>
    </At>
  )
  return (
    <At x={x} y={y} s={s}>
      <g className="ss-rd-bob" style={{ animationDelay: `${delay}s` }}>
        {leg(-22, 'ss-leg-b')}{leg(26, 'ss-leg-b')}
        <ellipse cx="0" cy="0" rx="38" ry="20" fill={fur} />
        <ellipse cx="0" cy="9" rx="26" ry="8" fill="#E3B58A" opacity=".85" />
        {leg(-10, 'ss-leg-a')}{leg(14, 'ss-leg-a')}
        <circle cx="40" cy="-6" r="7" fill="#fff" />
        <path d="M-24 -10 Q-40 -14 -50 -40 L-34 -44 Q-26 -24 -8 -16 Z" fill={fur} />
        <path d="M-30 -14 Q-24 -2 -14 -8" fill="none" stroke="#F45D62" strokeWidth="6" strokeLinecap="round" />
        <circle cx="-22" cy="-2" r="3.5" fill="#FFCE58" />
        <ellipse cx="-56" cy="-44" rx="15" ry="12" fill={fur} />
        <ellipse cx="-69" cy="-40" rx="10" ry="7.5" fill="#D9A06F" />
        <path d="M-47 -54 Q-58 -66 -52 -78 M-50 -64 Q-40 -72 -36 -82 M-56 -62 Q-66 -66 -72 -76" fill="none" stroke="#6B4426" strokeWidth="3.2" strokeLinecap="round" />
        <ellipse cx="-45" cy="-54" rx="4" ry="8" transform="rotate(-25 -45 -54)" fill={fur} />
        <circle cx="-58" cy="-47" r="2.6" fill="#2B1B2B" /><circle cx="-57.2" cy="-47.8" r=".9" fill="#fff" />
        <circle cx="-77" cy="-41" r="4.6" fill={rudolph ? '#FF2D3D' : '#4A2E2E'} />
        {rudolph && (
          <At x={-77} y={-41}>
            <g className="ss-nose"><circle r="20" fill="url(#ss-nose-glow)" /></g>
            <circle r="4.6" fill="#FF2D3D" /><circle cx="-1.4" cy="-1.6" r="1.4" fill="#fff" opacity=".8" />
          </At>
        )}
      </g>
    </At>
  )
}

export function SleighSanta({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <At x={x} y={y} s={s}>
      {/* runner and supports */}
      <path d="M96 60 L-70 60 Q-114 60 -114 30 Q-114 18 -102 20" fill="none" stroke="#F5B52E" strokeWidth="7" strokeLinecap="round" />
      <path d="M-50 60 V44 M50 60 V44" stroke="#F5B52E" strokeWidth="5" strokeLinecap="round" />
      {/* gift sack behind Santa */}
      <path d="M56 -8 Q36 -52 70 -66 Q102 -52 92 -8 Z" fill="#FF9EC4" />
      <path d="M60 -50 Q72 -44 84 -50" fill="none" stroke="#FFCE58" strokeWidth="4" strokeLinecap="round" />
      <Gift x={70} y={-62} s={0.55} body="#70CFFF" ribbon="#fff" />
      <Gift x={86} y={-58} s={0.45} body="#FFCE58" ribbon="#F45D62" />
      {/* seat back */}
      <path d="M100 -8 Q114 -40 98 -58 L80 -52 Q94 -34 86 -8 Z" fill="#D63A4A" />
      {/* Santa */}
      <path d="M-34 -6 Q-38 -54 -4 -60 Q30 -54 26 -6 Z" fill="#F45D62" />
      <rect x="-34" y="-30" width="60" height="8" fill="#3A2540" />
      <rect x="-12" y="-32" width="14" height="12" rx="2" fill="#FFCE58" /><rect x="-8" y="-29" width="6" height="6" rx="1" fill="#3A2540" />
      <rect x="-9" y="-58" width="10" height="52" rx="4" fill="#fff" opacity=".95" />
      <circle cx="-4" cy="-74" r="19" fill="#FFD9BF" />
      <path d="M-25 -72 Q-28 -40 -4 -37 Q20 -40 17 -72 Q6 -58 -4 -58 Q-14 -58 -25 -72 Z" fill="#fff" />
      <ellipse cx="-12" cy="-62" rx="8" ry="4" fill="#fff" transform="rotate(12 -12 -62)" />
      <ellipse cx="4" cy="-62" rx="8" ry="4" fill="#fff" transform="rotate(-12 4 -62)" />
      <circle cx="-4" cy="-68" r="4" fill="#FF9EB0" />
      <circle cx="-13" cy="-76" r="2.2" fill="#2B1B2B" /><circle cx="6" cy="-76" r="2.2" fill="#2B1B2B" />
      <circle cx="-17" cy="-70" r="3.4" fill="#FF9EB0" opacity=".6" /><circle cx="10" cy="-70" r="3.4" fill="#FF9EB0" opacity=".6" />
      <path d="M-24 -82 Q-18 -116 12 -108 Q30 -102 32 -88 Q22 -92 20 -82 Z" fill="#F45D62" />
      <rect x="-28" y="-86" width="52" height="12" rx="6" fill="#fff" />
      <circle cx="32" cy="-88" r="8" fill="#fff" />
      {/* waving arm: pivots at the shoulder */}
      <At x={-28} y={-42}>
        <g className="ss-wave">
          <path d="M0 0 Q-20 -8 -22 -34" fill="none" stroke="#D63A4A" strokeWidth="13" strokeLinecap="round" />
          <circle cx="-22" cy="-38" r="8" fill="#fff" />
        </g>
      </At>
      {/* sleigh body */}
      <path d="M-100 -8 L100 -8 Q100 36 60 46 L-70 46 Q-106 40 -100 -8 Z" fill="url(#ss-sleigh)" />
      <path d="M-100 -8 H100" stroke="#FFCE58" strokeWidth="7" strokeLinecap="round" />
      <path d="M-84 18 Q-30 30 40 18" fill="none" stroke="#FFCE58" strokeWidth="4" strokeLinecap="round" opacity=".9" />
      {[-60, -20, 20, 60].map((cx) => <circle key={cx} cx={cx} cy="2" r="2.8" fill="#fff" />)}
    </At>
  )
}

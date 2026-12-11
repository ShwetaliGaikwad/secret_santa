import { motion, useReducedMotion } from 'framer-motion'

/** Gingerbread mascot drawn as inline SVG so it stays crisp and dependency-free. */
export function ChristmasMascot({ size = 160, waving = true }: { size?: number; waving?: boolean }) {
  const reduce = useReducedMotion()
  return (
    <motion.svg
      role="img"
      aria-label="Gingerbread mascot"
      width={size}
      height={size}
      viewBox="0 0 120 120"
      animate={reduce ? undefined : { y: [0, -6, 0] }}
      transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}
    >
      <ellipse cx="60" cy="112" rx="28" ry="5" fill="#593D69" opacity=".15" />
      <motion.g
        style={{ originX: '88px', originY: '62px' }}
        animate={waving && !reduce ? { rotate: [0, -18, 6, -18, 0] } : undefined}
        transition={{ repeat: Infinity, duration: 2.2, repeatDelay: 1 }}
      >
        <rect x="84" y="40" width="22" height="16" rx="8" fill="#D9A066" transform="rotate(-35 90 50)" />
      </motion.g>
      <rect x="14" y="58" width="22" height="16" rx="8" fill="#D9A066" />
      <rect x="38" y="64" width="16" height="42" rx="8" fill="#D9A066" />
      <rect x="66" y="64" width="16" height="42" rx="8" fill="#D9A066" />
      <rect x="32" y="50" width="56" height="56" rx="24" fill="#E3AE72" />
      <circle cx="60" cy="34" r="28" fill="#E3AE72" />
      <circle cx="50" cy="31" r="4" fill="#593D69" />
      <circle cx="70" cy="31" r="4" fill="#593D69" />
      <circle cx="42" cy="40" r="5" fill="#FF75A9" opacity=".6" />
      <circle cx="78" cy="40" r="5" fill="#FF75A9" opacity=".6" />
      <path d="M50 42 Q60 52 70 42" stroke="#593D69" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M36 54 Q60 70 84 54 L84 62 Q60 78 36 62 Z" fill="#F45D62" />
      <circle cx="60" cy="78" r="4" fill="#fff" />
      <circle cx="60" cy="92" r="4" fill="#69D8B2" />
      <path d="M36 14 L60 -2 L84 14 Z" fill="#F45D62" transform="translate(0 6)" />
      <circle cx="60" cy="4" r="5" fill="#fff" />
    </motion.svg>
  )
}

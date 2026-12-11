import { motion, useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'

type Variant = 'pink' | 'mint' | 'lavender' | 'sunshine' | 'ghost'
const STYLES: Record<Variant, string> = {
  pink: 'bg-gradient-to-b from-[#FF8DBA] to-[#FF5C97] text-white shadow-glow-pink hover:shadow-glow-pink-hover',
  mint: 'bg-gradient-to-b from-[#8DEBCB] to-[#4FCFA3] text-plum shadow-glow-mint hover:shadow-glow-mint-hover',
  lavender: 'bg-gradient-to-b from-[#BEA8FF] to-[#9577F5] text-white shadow-candy',
  sunshine: 'bg-gradient-to-b from-[#FFDD84] to-[#FFC23F] text-plum shadow-candy',
  ghost: 'bg-white text-plum border-2 border-plum/15 shadow-candy',
}

interface Props {
  children: ReactNode
  variant?: Variant
  to?: string
  onClick?: () => void
  type?: 'button' | 'submit'
  disabled?: boolean
  className?: string
  fullWidth?: boolean
  /** Decorative leading icon that wiggles on hover. */
  icon?: ReactNode
  /** Shows a spinner, blocks repeat clicks, and keeps the button the same size. */
  loading?: boolean
  /** Visual outcome of the last action. The caller still shows the message text. */
  status?: 'success' | 'error'
}

const Spinner = () => (
  <span aria-hidden="true" className="absolute inset-0 grid place-items-center">
    <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-current border-t-transparent" />
  </span>
)

export function FestiveButton({ children, variant = 'pink', to, onClick, type = 'button', disabled, className = '', fullWidth, icon, loading, status }: Props) {
  const reduce = useReducedMotion()
  const ring = status === 'error' ? 'ring-4 ring-coral/60' : status === 'success' ? 'ring-4 ring-mint/70' : ''
  const cls = `group relative inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-7 py-3 font-display text-lg font-semibold transition-shadow focus-visible:outline-4 disabled:cursor-not-allowed disabled:opacity-60 ${STYLES[variant]} ${ring} ${fullWidth ? 'w-full' : ''} ${className}`
  const inner = (
    <>
      <span className={`inline-flex items-center gap-2 ${loading ? 'invisible' : ''}`}>
        {icon && <span aria-hidden="true" className="btn-icon">{icon}</span>}
        {status === 'success' && <span aria-hidden="true">✓</span>}
        {children}
      </span>
      {loading && <Spinner />}
    </>
  )
  const motionProps = reduce ? {} : { whileHover: { y: -3, scale: 1.03 }, whileTap: { y: 3, scale: 0.96 } }
  if (to) {
    return (
      <motion.span className={fullWidth ? 'block' : 'inline-block'} {...motionProps}>
        <Link to={to} className={cls}>{inner}</Link>
      </motion.span>
    )
  }
  return (
    <motion.button type={type} onClick={onClick} disabled={disabled || loading} aria-busy={loading || undefined} className={cls} {...motionProps}>
      {inner}
    </motion.button>
  )
}

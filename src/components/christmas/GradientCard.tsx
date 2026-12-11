import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

const TONES = {
  pink: 'from-bubblegum/25 to-white',
  mint: 'from-mint/30 to-white',
  lavender: 'from-lavender/25 to-white',
  sunshine: 'from-sunshine/35 to-white',
  ice: 'from-ice/30 to-white',
} as const

export function GradientCard({ children, tone = 'pink', className = '', hover = true }: { children: ReactNode; tone?: keyof typeof TONES; className?: string; hover?: boolean }) {
  return (
    <motion.div
      whileHover={hover ? { y: -6, rotate: -0.6 } : undefined}
      className={`rounded-[2rem] border-2 border-white bg-gradient-to-br p-6 shadow-soft ${TONES[tone]} ${className}`}
    >
      {children}
    </motion.div>
  )
}

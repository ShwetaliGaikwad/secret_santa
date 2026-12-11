import type { GroupStatus } from '@/types'
export const MIN_PARTICIPANTS = 3
export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AUD', 'CAD'] as const
export const STATUS_META: Record<GroupStatus, { label: string; color: string }> = {
  draft: { label: 'Draft', color: 'bg-plum/15 text-plum' },
  open: { label: 'Open', color: 'bg-mint text-plum' },
  locked: { label: 'Locked', color: 'bg-sunshine text-plum' },
  draw_completed: { label: 'Draw completed', color: 'bg-lavender text-white' },
  completed: { label: 'Completed', color: 'bg-ice text-plum' },
  cancelled: { label: 'Cancelled', color: 'bg-coral text-white' },
}

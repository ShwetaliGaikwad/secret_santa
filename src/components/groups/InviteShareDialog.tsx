import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { FestiveButton } from '@/components/christmas/FestiveButton'
import { api } from '@/services/api'

export function InviteShareDialog({ open, onClose, groupId, groupName, memberId, memberName }: { open: boolean; onClose: () => void; groupId: string; groupName: string; memberId?: string; memberName?: string }) {
  const [link, setLink] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (!open) { setLink(''); setError(''); setCopied(false) } }, [open])

  const generate = async () => {
    setBusy(true); setError('')
    try {
      const r = await api<{ path: string }>(`/groups/${groupId}/invitations`, { method: 'POST', body: memberId ? { memberId } : { maxUses: 20, expiresInDays: 7 } })
      setLink(`${location.origin}${r.path}`)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create link.') } finally { setBusy(false) }
  }
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true) } catch { setError('Copy failed. Select the link and copy it manually.') } }

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-plum/50 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div role="dialog" aria-modal="true" aria-label="Invite" className="w-full max-w-md rounded-[2rem] bg-white p-6 shadow-soft" initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between"><h2 className="text-2xl">Invite {memberName ?? `to ${groupName}`}</h2><button aria-label="Close" onClick={onClose}><X /></button></div>
            <p className="mt-2 font-semibold text-plum/75">{memberId ? 'A personal single-use link for this person.' : 'A shareable link (up to 20 joins, valid 7 days).'} It is shown once, so copy it now.</p>
            {!link ? <div className="mt-4"><FestiveButton variant="mint" disabled={busy} onClick={generate}>{busy ? 'Creating…' : 'Create invite link'}</FestiveButton></div> : (
              <>
                <input readOnly value={link} className="field mt-4" aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} />
                <div className="mt-4"><FestiveButton variant="mint" onClick={copy}>{copied ? 'Copied!' : 'Copy link'}</FestiveButton></div>
              </>
            )}
            {error && <p role="alert" className="mt-3 font-bold text-coral">{error}</p>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

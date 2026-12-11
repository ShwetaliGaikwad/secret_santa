import { useEffect, useRef, useState } from 'react'
import { Music, VolumeX } from 'lucide-react'
import { useApi } from '@/hooks/useApi'
import type { Me } from '@/types'

const SRC = '/audio/jingle-bells.mp3'
const MUTE_KEY = 'ssw_music_muted'
const readMuted = () => { try { return localStorage.getItem(MUTE_KEY) === '1' } catch { return false } }

/**
 * Plays Jingle Bells on a loop while someone is signed in (account or guest). It lives at the app root, so
 * navigating between pages never restarts it, and it stops when they sign out. A browser may refuse to start sound
 * without a prior click or key press (for example after a plain page reload); then a clear button asks first.
 */
export default function ChristmasMusic() {
  useApi<Me>('/me') // keeps the session warm; the music no longer depends on it
  const signedIn = true
  const audio = useRef<HTMLAudioElement | null>(null)
  const [muted, setMuted] = useState(readMuted)
  const [blocked, setBlocked] = useState(false)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (!signedIn) return
    const a = new Audio(SRC)
    a.loop = true
    a.volume = 0.5
    a.onplaying = () => { setPlaying(true); setBlocked(false) }
    a.onpause = () => setPlaying(false)
    audio.current = a
    // Browsers refuse sound until the visitor has touched the page, so also start on the first tap, click or key press.
    const kick = () => { if (!readMuted() && a.paused) a.play().catch(() => setBlocked(true)) }
    const events = ['pointerdown', 'keydown', 'touchstart'] as const
    events.forEach((ev) => window.addEventListener(ev, kick, { once: true, passive: true }))
    kick()
    return () => {
      events.forEach((ev) => window.removeEventListener(ev, kick))
      a.pause(); a.removeAttribute('src'); a.load(); audio.current = null; setPlaying(false); setBlocked(false) }
  }, [signedIn])

  const toggle = () => {
    const a = audio.current
    if (!a) return
    if (a.paused) { try { localStorage.setItem(MUTE_KEY, '0') } catch { /* private mode */ } setMuted(false); a.play().catch(() => setBlocked(true)) }
    else { try { localStorage.setItem(MUTE_KEY, '1') } catch { /* private mode */ } setMuted(true); a.pause() }
  }

  if (!signedIn) return null
  const off = !playing
  return (
    <div className="fixed bottom-[4.75rem] right-3 z-[60] md:bottom-4 md:right-4">
      <button type="button" onClick={toggle} aria-pressed={playing} aria-label={playing ? 'Pause Christmas music' : 'Play Christmas music'}
        className={`inline-flex min-h-12 items-center gap-2 rounded-full px-4 font-display font-bold shadow-candy transition hover:scale-105 focus-visible:outline-2 ${blocked && !muted ? 'bg-bubblegum text-white animate-pulse' : 'bg-white text-plum'}`}>
        {off ? <VolumeX size={20} /> : <Music size={20} className="text-bubblegum" />}
        <span className={blocked && !muted ? '' : 'hidden sm:inline'}>{blocked && !muted ? '🔔 Play Christmas music' : playing ? 'Music on' : 'Music off'}</span>
      </button>
    </div>
  )
}

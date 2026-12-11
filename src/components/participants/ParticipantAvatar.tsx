export function ParticipantAvatar({ avatar, name, size = 'md' }: { avatar: string; name: string; size?: 'sm' | 'md' | 'lg' }) {
  const s = { sm: 'h-8 w-8 text-lg', md: 'h-11 w-11 text-2xl', lg: 'h-16 w-16 text-4xl' }[size]
  return <span role="img" aria-label={name} title={name} className={`inline-grid place-items-center rounded-full border-2 border-white bg-sunshine shadow-soft ${s}`}>{avatar}</span>
}

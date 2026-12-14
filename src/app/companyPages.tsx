import { NotesAdmin } from './adminNotes'
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '@/services/api'
import { invalidateAll, useApi } from '@/hooks/useApi'
import { useMe } from '@/components/auth/RequireAuth'
import { LoadingAnimation } from '@/components/christmas/LoadingAnimation'

const card = 'rounded-3xl bg-white/90 p-5 shadow-soft'
const btn = 'min-h-11 rounded-full px-5 py-2 font-display font-bold transition disabled:opacity-50'
const primary = `${btn} bg-bubblegum text-white shadow-candy hover:scale-[1.03]`
const ghost = `${btn} bg-white text-plum ring-1 ring-plum/15 hover:bg-lavender/15`
const msg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.')

// ============================ Employees: join through the shared link ============================

interface Roster { open: boolean; people: { id: string; name: string }[] }

export function CompanyJoinPage() {
  const nav = useNavigate()
  const { data, loading } = useApi<Roster>('/company/roster')
  const [id, setId] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [filter, setFilter] = useState('')
  const codeRef = useRef<HTMLInputElement>(null)
  const shown = useMemo(() => (data?.people ?? []).filter((p) => p.name.toLowerCase().includes(filter.trim().toLowerCase())), [data, filter])
  const chosen = data?.people.find((p) => p.id === id)
  // Exactly one match: pick it for the person, so a single tap on Join is enough.
  useEffect(() => { if (filter.trim() && shown.length === 1) setId(shown[0].id) }, [filter, shown])

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr('')
    if (!id) return setErr('Choose your name from the list.')
    if (!code.trim()) return setErr('Enter your access code.')
    setBusy(true)
    try {
      await api<{ groupId: string }>('/company/join', { method: 'POST', body: { employeeId: id, code } })
      invalidateAll(); nav('/dashboard')
    } catch (x) { setErr(msg(x)) } finally { setBusy(false) }
  }
  if (loading) return <LoadingAnimation />
  return (
    <section className="mx-auto max-w-xl px-4 py-10">
      <h1 className="font-display text-4xl font-bold">Join the company Secret Santa 🎁</h1>
      {!data?.open ? (
        <p className={`${card} mt-6 font-semibold`}>Joining is not open yet. Please check back once the organizer opens it.</p>
      ) : (
        <form onSubmit={submit} className={`${card} mt-6 space-y-4`} noValidate>
          <p className="text-plum/80">No email needed. Pick your name and type the personal access code you were given.</p>
          <label className="block"><span className="font-bold">1. Find your name</span>
            <input className="field mt-1" placeholder="Start typing your name" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Search names" autoComplete="off" />
          </label>
          <div>
            <ul role="listbox" aria-label="Your name" className="max-h-56 space-y-1 overflow-y-auto rounded-2xl border-2 border-lavender/40 bg-white p-2">
              {shown.map((p) => {
                const on = p.id === id
                return (
                  <li key={p.id} role="option" aria-selected={on}>
                    <button type="button" onClick={() => { setId(p.id); setErr(''); setFilter(''); codeRef.current?.focus() }}
                      className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-left font-semibold transition ${on ? 'bg-bubblegum text-white' : 'hover:bg-lavender/20'}`}>
                      <span>{p.name}</span>{on && <span aria-hidden="true">✓</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
            {shown.length === 0 && <p className="mt-1 text-sm text-plum/70">No name matches. Ask the organizer to check the list.</p>}
            <p role="status" aria-live="polite" className="mt-2 font-semibold">{chosen ? <>Signing in as <b>{chosen.name}</b>. <button type="button" className="underline" onClick={() => setId('')}>Change</button></> : 'Tap your name in the list.'}</p>
          </div>
          <label className="block"><span className="font-bold">2. Your access code</span>
            <input ref={codeRef} className="field mt-1 tracking-widest" placeholder="XXXXX-XXXXX" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          </label>
          {err && <p role="alert" className="font-bold text-coral">{err}</p>}
          <button className={`${primary} w-full`} disabled={busy}>{busy ? 'Checking…' : 'Join Secret Santa'}</button>
          <p className="text-sm text-plum/70">Lost your code? Ask the organizer for a new one. Wrong codes lock a name for 15 minutes.</p>
        </form>
      )}
    </section>
  )
}

// ============================ Administrator dashboard ============================

interface Overview {
  groupId: string
  event: { name: string; exchangeDate: string; minBudget: number; maxBudget: number; currency: string; joinOpen: boolean; listComplete: boolean; status: string }
  totals: { employees: number; withAccessCode: number; joined: number; notJoined: number; wishlistsStarted: number }
}
interface Emp { id: string; employeeCode: string; name: string; email: string | null; department: string; hasCode: boolean; joined: boolean; locked: boolean; wishlistItems: number; loggedIn: boolean; lastLogin: string | null; accountCreated: boolean; messagesSent: number; hasPreferences: boolean }
interface Readiness { drawn: boolean; listComplete: boolean; participants: number; total?: number; waiting?: number; spun?: number; enoughParticipants: boolean; configurationValid: boolean; ready: boolean }
interface PreviewRow { line: number; status: 'new' | 'update' | 'duplicate' | 'invalid'; reason?: string; data?: { name: string } }
interface IssuedCode { id: string; name: string; employeeCode: string; code: string }

export function AdminPage() {
  const { data: me, loading } = useMe()
  if (loading) return <LoadingAnimation />
  if (!me || me.kind !== 'user') {
    return <Gate>Sign in with your administrator account to continue. <Link className="font-bold underline" to="/login" state={{ from: '/admin' }}>Log in</Link></Gate>
  }
  if (!me.isAdmin) return <Setup />
  return <Dashboard />
}

const Gate = ({ children }: { children: ReactNode }) => <section className="mx-auto max-w-xl px-4 py-12"><p className={`${card} font-semibold`}>{children}</p></section>

function Setup() {
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async (e: FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { await api('/company/admin/claim', { method: 'POST', body: { setupCode: code } }); invalidateAll() } catch (x) { setErr(msg(x)) } finally { setBusy(false) }
  }
  return (
    <section className="mx-auto max-w-xl px-4 py-12">
      <form onSubmit={go} className={`${card} space-y-4`}>
        <h1 className="font-display text-3xl font-bold">Administrator setup</h1>
        <p className="text-plum/80">Enter the private setup code stored on the server. It works once: the first account to use it becomes the only administrator.</p>
        <input className="field" type="password" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Setup code" />
        {err && <p role="alert" className="font-bold text-coral">{err}</p>}
        <button className={primary} disabled={busy || !code}>Become administrator</button>
      </form>
    </section>
  )
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cell = '', quoted = false
  const t = (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text)
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]
    if (quoted) {
      if (ch === '"' && t[i + 1] === '"') { cell += '"'; i++ } else if (ch === '"') quoted = false; else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = '' }
    else cell += ch
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter((r) => r.some((c) => c.trim()))
}
function toRecords(grid: string[][]): Record<string, string>[] {
  if (!grid.length) return []
  const first = grid[0].map((h) => h.trim().toLowerCase())
  const hasHeader = first.some((h) => /name|employee|email|dept/.test(h))
  const head = hasHeader ? grid[0].map((h) => h.trim()) : ['Name', ...grid[0].slice(1).map((_, i) => `col${i + 1}`)]
  return (hasHeader ? grid.slice(1) : grid).map((r) => Object.fromEntries(head.map((h, i) => [h, String(r[i] ?? '').trim()])))
}

function downloadCsv(name: string, rows: string[][]) {
  const safe = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`
  const blob = new Blob([rows.map((r) => r.map(safe).join(',')).join('\n')], { type: 'text/csv' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); URL.revokeObjectURL(a.href)
}

function Dashboard() {
  const { data: ov, reload } = useApi<Overview>('/company/admin/overview')
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'joined' | 'not-joined'>('all')
  const [sort, setSort] = useState<'name' | 'status' | 'last-login'>('name')
  const { data: list } = useApi<{ employees: Emp[] }>(`/company/admin/employees?filter=${filter}&sort=${sort}${q ? `&q=${encodeURIComponent(q)}` : ''}`)
  const { data: ready } = useApi<Readiness>('/company/admin/draw/readiness')
  const { data: wishes } = useApi<{ wishlists: { name: string; items: { title: string; description: string; category: string | null; estimatedPrice: number | null; url: string | null }[] }[] }>('/company/admin/wishlists')
  const { data: assigned } = useApi<{ assignments: { giver: string; receiver: string }[] }>('/company/admin/assignments')
  const [note, setNote] = useState('')
  const [err, setErr] = useState('')
  const [codes, setCodes] = useState<IssuedCode[]>([])
  const [newName, setNewName] = useState('')
  const [preview, setPreview] = useState<{ rows: Record<string, string>[]; result: PreviewRow[] } | null>(null)
  const [confirmWord, setConfirmWord] = useState('')
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null)

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setErr(''); setNote('')
    try { await fn(); if (ok) setNote(ok); invalidateAll() } catch (x) { setErr(msg(x)) }
  }
  if (!ov) return <LoadingAnimation />
  const e = ov.event, drawn = ready?.drawn ?? false

  const addOne = (ev: FormEvent) => { ev.preventDefault(); if (!newName.trim()) return; void run(async () => { await api('/company/admin/employees', { method: 'POST', body: { name: newName } }); setNewName('') }, 'Added.') }
  const onFile = async (f: File | undefined) => {
    if (!f) return
    setErr(''); setNote('')
    try {
      const grid = /\.xlsx$/i.test(f.name)
        ? (await (await import('read-excel-file/browser')).readSheet(f)).map((r) => r.map((c) => (c == null ? '' : String(c))))
        : parseCsv(await f.text())
      const rows = toRecords(grid).slice(0, 300)
      if (!rows.length) return setErr('No rows found in that file.')
      const { preview: result } = await api<{ preview: PreviewRow[] }>('/company/admin/employees/import', { method: 'POST', body: { dryRun: true, onDuplicate: 'skip', rows } })
      setPreview({ rows, result })
    } catch (x) { setErr(msg(x)) }
  }
  const commit = () => preview && void run(async () => { const r = await api<{ created: number }>('/company/admin/employees/import', { method: 'POST', body: { dryRun: false, onDuplicate: 'skip', rows: preview.rows } }); setPreview(null); setNote(`Imported ${r.created} people.`) })
  const issueAll = () => void run(async () => { const r = await api<{ codes: IssuedCode[] }>('/company/admin/codes', { method: 'POST' }); setCodes(r.codes) }, undefined)
  const reissue = (p: Emp) => void run(async () => { const r = await api<{ code: string }>(`/company/admin/employees/${p.id}/code`, { method: 'POST' }); setCodes([{ id: p.id, name: p.name, employeeCode: p.employeeCode, code: r.code }]) })
  const setting = (body: Record<string, unknown>, ok?: string) => run(() => api('/company/admin/settings', { method: 'PUT', body }), ok)
  const reset = () => run(() => api('/company/admin/draw/reset', { method: 'POST', body: { confirm: confirmWord.trim() } }), 'Draw reset. Everyone can spin again.').then(() => setConfirmWord(''))
  const joinLink = `${location.origin}/company`
  const counts = preview ? preview.result.reduce((a, r) => ({ ...a, [r.status]: (a[r.status] ?? 0) + 1 }), {} as Record<string, number>) : {}

  return (
    <section className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <header><h1 className="font-display text-4xl font-bold">Admin dashboard</h1><p className="text-plum/70">Only you can see this page.</p></header>
      <div aria-live="polite">{note && <p className="rounded-2xl bg-mint/40 p-3 font-bold">{note}</p>}{err && <p role="alert" className="rounded-2xl bg-coral/15 p-3 font-bold text-coral">{err}</p>}</div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {([['Total employees', ov.totals.employees], ['Joined', ov.totals.joined], ['Not joined', ov.totals.notJoined], ['Have access code', ov.totals.withAccessCode], ['Wishlists started', ov.totals.wishlistsStarted]] as const).map(([l, v]) => (
          <div key={l} className={card}><p className="text-sm font-bold text-plum/70">{l}</p><p className="font-display text-3xl font-bold">{v}</p></div>
        ))}
      </div>

      <div className={card}>
        <h2 className="font-display text-2xl font-bold">Event settings</h2>
        <p className="mt-1 text-sm">Status: <b>{drawn ? 'Draw final' : e.joinOpen ? 'Joining open' : 'Setup mode'}</b></p>
        <div className="mt-3 flex flex-wrap gap-3">
          <button className={ghost} disabled={drawn} onClick={() => setting({ joinOpen: !e.joinOpen }, e.joinOpen ? 'Joining closed.' : 'Joining is open.')}>{e.joinOpen ? 'Close joining' : 'Open joining'}</button>
          <button className={ghost} disabled={drawn} onClick={() => setting({ listComplete: !e.listComplete }, e.listComplete ? 'List reopened.' : 'Employee list marked complete.')}>{e.listComplete ? 'Employee list: complete ✓ (reopen)' : 'Mark employee list complete'}</button>
        </div>
        <form className="mt-4 grid gap-3 sm:grid-cols-4" onSubmit={(ev) => { ev.preventDefault(); const f = new FormData(ev.currentTarget); void setting({ name: String(f.get('name')), exchangeDate: String(f.get('date')), minBudget: Number(f.get('min')), maxBudget: Number(f.get('max')) }, 'Saved.') }}>
          <label className="sm:col-span-2"><span className="text-sm font-bold">Event name</span><input name="name" className="field" defaultValue={e.name} /></label>
          <label><span className="text-sm font-bold">Exchange date</span><input name="date" type="date" className="field" defaultValue={e.exchangeDate} /></label>
          <span className="hidden sm:block" />
          <label><span className="text-sm font-bold">Min budget ({e.currency})</span><input name="min" type="number" min={0} className="field" defaultValue={e.minBudget} /></label>
          <label><span className="text-sm font-bold">Max budget ({e.currency})</span><input name="max" type="number" min={0} className="field" defaultValue={e.maxBudget} /></label>
          <button className={`${primary} self-end`}>Save</button>
        </form>
        <p className="mt-4 text-sm font-bold">Link to share with employees</p>
        <div className="flex flex-wrap items-center gap-2"><code className="rounded-xl bg-plum/5 px-3 py-2 text-sm">{joinLink}</code><button className={ghost} onClick={() => void navigator.clipboard?.writeText(joinLink).then(() => setNote('Link copied.'))}>Copy link</button></div>
      </div>

      <div className={card}>
        <h2 className="font-display text-2xl font-bold">Employee directory</h2>
        {ov.totals.employees === 0 && <p className="mt-2 rounded-2xl bg-sunshine/30 p-3 font-semibold">The directory is empty. Add the real names below or import a file. Nothing is pre-filled and no draw can run until you do.</p>}
        <form onSubmit={addOne} className="mt-3 flex flex-wrap gap-2"><input className="field max-w-xs" placeholder="Full name exactly as it should appear" value={newName} onChange={(x) => setNewName(x.target.value)} aria-label="New employee name" disabled={drawn} /><button className={primary} disabled={drawn}>Add person</button></form>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className={`${ghost} cursor-pointer`}>Import CSV or Excel<input type="file" accept=".csv,.xlsx" className="sr-only" disabled={drawn} onChange={(x) => { void onFile(x.target.files?.[0]); x.target.value = '' }} /></label>
          <span className="text-sm text-plum/70">First column or a "Name" column. Optional: Employee ID, Department, Email.</span>
        </div>
        {preview && (
          <div className="mt-3 rounded-2xl bg-plum/5 p-3">
            <p className="font-bold">Preview: {counts.new ?? 0} new, {counts.duplicate ?? 0} duplicates skipped, {counts.invalid ?? 0} invalid</p>
            <ul className="mt-2 max-h-48 overflow-auto text-sm">{preview.result.map((r) => <li key={r.line} className={r.status === 'new' ? '' : 'text-coral'}>Row {r.line}: {r.data?.name ?? '(unreadable)'} — {r.status}{r.reason ? ` (${r.reason})` : ''}</li>)}</ul>
            <div className="mt-3 flex gap-2"><button className={primary} onClick={commit} disabled={!counts.new}>Import {counts.new ?? 0} people</button><button className={ghost} onClick={() => setPreview(null)}>Cancel</button></div>
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <input className="field max-w-xs" placeholder="Search names" value={q} onChange={(x) => setQ(x.target.value)} aria-label="Search employees" />
          {(['all', 'joined', 'not-joined'] as const).map((f) => <button key={f} className={`${btn} ${filter === f ? 'bg-plum text-white' : 'bg-white ring-1 ring-plum/15'}`} onClick={() => setFilter(f)}>{f === 'all' ? 'All' : f === 'joined' ? 'Joined' : 'Not joined'}</button>)}
          <select className="field max-w-[11rem]" aria-label="Sort employees" value={sort} onChange={(x) => setSort(x.target.value as typeof sort)}><option value="name">Sort: name</option><option value="status">Sort: status</option><option value="last-login">Sort: last login</option></select>
          <button className={ghost} onClick={issueAll} disabled={drawn}>Create codes for everyone without one</button>
        </div>
        {codes.length > 0 && (
          <div className="mt-3 rounded-2xl bg-sunshine/30 p-3">
            <p className="font-bold">Access codes are shown only now. Download them, then share each code privately with its owner.</p>
            <ul className="mt-2 max-h-48 overflow-auto font-mono text-sm">{codes.map((c) => <li key={c.id}>{c.name}: <b>{c.code}</b></li>)}</ul>
            <div className="mt-2 flex gap-2"><button className={primary} onClick={() => downloadCsv('access-codes.csv', [['Name', 'Employee ID', 'Access code'], ...codes.map((c) => [c.name, c.employeeCode, c.code])])}>Download CSV</button><button className={ghost} onClick={() => setCodes([])}>Hide codes</button></div>
          </div>
        )}
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm"><thead><tr className="border-b border-plum/10"><th className="py-2">Name</th><th>ID</th><th>Status</th><th>Last login</th><th>Activity</th><th>Code</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {(list?.employees ?? []).map((p) => (
                <tr key={p.id} className="border-b border-plum/5">
                  <td className="py-2 font-semibold">{editing?.id === p.id
                    ? <form className="flex gap-1" onSubmit={(ev) => { ev.preventDefault(); void run(() => api(`/company/admin/employees/${p.id}`, { method: 'PATCH', body: { name: editing.name } }), 'Saved.').then(() => setEditing(null)) }}><input className="field !py-1" value={editing.name} onChange={(x) => setEditing({ id: p.id, name: x.target.value })} aria-label="Edit name" /><button className={ghost}>Save</button></form>
                    : p.name}</td>
                  <td>{p.employeeCode}</td>
                  <td>{p.joined ? '✅ Registered' : '⏳ Not registered'}{p.locked ? ' 🔒 locked' : ''}</td>
                  <td>{p.loggedIn && p.lastLogin ? new Date(p.lastLogin).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                  <td className="whitespace-nowrap">{p.joined ? `🎁 ${p.wishlistItems > 0 ? p.wishlistItems : 'none'} · ${p.hasPreferences ? '✅ prefs' : 'no prefs'} · ✉️ ${p.messagesSent}` : '—'}</td>
                  <td>{p.hasCode ? 'Issued' : 'Not issued'}</td>
                  <td className="space-x-1 text-right whitespace-nowrap">
                    <button className="font-bold underline disabled:opacity-40" disabled={drawn} onClick={() => setEditing({ id: p.id, name: p.name })}>Edit</button>
                    <button className="font-bold underline disabled:opacity-40" disabled={drawn} onClick={() => reissue(p)}>{p.hasCode ? 'New code' : 'Code'}</button>
                    {!p.joined && <button className="font-bold text-coral underline disabled:opacity-40" disabled={drawn} onClick={() => { if (confirm(`Remove ${p.name} from the directory?`)) void run(() => api(`/company/admin/employees/${p.id}`, { method: 'DELETE' }), 'Removed.') }}>Remove</button>}
                  </td>
                </tr>
              ))}
              {list && list.employees.length === 0 && <tr><td colSpan={5} className="py-4 text-plum/70">No one to show.</td></tr>}
            </tbody></table>
        </div>
        <p className="mt-3 text-sm text-plum/70">Taking part yourself? Pick your own name here (you sign in with your administrator account, not a code).</p>
        <ParticipateSelf employees={list?.employees ?? []} onDone={() => { reload(); invalidateAll() }} setErr={setErr} setNote={setNote} />
      </div>

      <div className={card}>
        <h2 className="font-display text-2xl font-bold">Secret Santa spins</h2>
        <p className="mt-1 text-sm text-plum/70">There is no organizer draw. Each person spins the wheel on their own Home page, and the name it lands on is their final match.</p>
        <ul className="mt-2 space-y-1 text-sm font-semibold">
          <li>{ready?.listComplete ? '✅' : '⬜'} Employee list marked complete</li>
          <li>{ready?.configurationValid ? '✅' : '⬜'} Private configuration is valid</li>
          <li>👥 Joined: {ready?.participants ?? 0} of {ready?.total ?? '…'}</li>
          <li>🎡 Spun: {ready?.spun ?? 0} of {ready?.total ?? '…'}</li>
        </ul>
        {!ready?.ready && <p className="mt-3 font-bold">Spinning opens for people once the employee list is marked complete and the private configuration is valid.</p>}
        {drawn && <p className="mt-3 rounded-2xl bg-mint/40 p-3 font-bold">Spinning has started. Matches are private and final, and the employee list is locked until you reset.</p>}
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label><span className="text-sm font-bold">Type <b>RESET</b> to clear every match</span><input className="field" value={confirmWord} onChange={(x) => setConfirmWord(x.target.value)} autoComplete="off" /></label>
          <button className={`${btn} bg-coral text-white`} disabled={!drawn || confirmWord.trim() !== 'RESET'} onClick={reset}>Reset all matches</button>
        </div>
        <p className="mt-2 text-sm text-plum/70">Resetting deletes every match and private chat so everyone can spin again. It does not remove anyone who joined.</p>
      </div>
      {drawn && (
        <div className={card}>
          <h2 className="font-display text-2xl font-bold">Secret Santa Assignments</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr><th className="p-2">Employee name</th><th className="p-2">Assigned recipient name</th></tr></thead>
              <tbody>{(assigned?.assignments ?? []).map((a) => <tr key={a.giver} className="border-t border-plum/10"><td className="p-2 font-semibold">{a.giver}</td><td className="p-2">{a.receiver}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      )}
      <div className={card}>
        <h2 className="font-display text-2xl font-bold">Wishlists</h2>
        <ul className="mt-3 space-y-3">
          {(wishes?.wishlists ?? []).map((w) => (
            <li key={w.name} className="rounded-2xl bg-white p-3">
              <p className="font-display text-lg font-bold">{w.name}</p>
              {w.items.length === 0 ? <p className="text-sm font-semibold text-plum/60">No items yet</p> : (
                <ul className="mt-1 space-y-1 text-sm">
                  {w.items.map((i, n) => (
                    <li key={n} className="break-words"><b>{i.title}</b>{i.category && ` · ${i.category}`}{i.estimatedPrice != null && ` · about ₹${i.estimatedPrice}`}{i.description && <span className="text-plum/75"> — {i.description}</span>}{i.url && <> · <a href={i.url} target="_blank" rel="noopener noreferrer nofollow" className="font-bold text-lavender underline">link</a></>}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </div>
      <NotesAdmin />
    </section>
  )
}

function ParticipateSelf({ employees, onDone, setErr, setNote }: { employees: Emp[]; onDone: () => void; setErr: (s: string) => void; setNote: (s: string) => void }) {
  const [id, setId] = useState('')
  const open = employees.filter((p) => !p.joined)
  return (
    <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={async (ev) => {
      ev.preventDefault(); setErr('')
      try { await api('/company/admin/participate', { method: 'POST', body: { employeeId: id } }); setNote('You are now taking part.'); setId(''); onDone() } catch (x) { setErr(msg(x)) }
    }}>
      <select className="field max-w-xs" value={id} onChange={(x) => setId(x.target.value)} aria-label="Your own name in the directory"><option value="">I am taking part as…</option>{open.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <button className={ghost} disabled={!id}>Add me as a participant</button>
    </form>
  )
}

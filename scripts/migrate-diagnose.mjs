/**
 * Safe production migration helper. It prints the REAL error that `drizzle-kit migrate` swallows, never prints the
 * connection string or password, and applies migrations only when explicitly told to.
 *
 *   node scripts/migrate-diagnose.mjs            read-only checks (SELECTs only)
 *   node scripts/migrate-diagnose.mjs --apply    applies ONLY the pending migrations, in one transaction
 *
 * DATABASE_URL must be given in the environment for the single command and is never written to a file.
 */
import pg from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { readMigrationFiles } from 'drizzle-orm/migrator'

const url = process.env.DATABASE_URL
const folder = 'database/migrations'
const apply = process.argv.includes('--apply')
if (!url) { console.error('DATABASE_URL is not set. Nothing was done.'); process.exit(2) }

const secrets = [url, (() => { try { return decodeURIComponent(new URL(url).password) } catch { return '' } })()].filter((s) => s && s.length > 3)
const redact = (v) => secrets.reduce((t, s) => t.split(s).join('***'), String(v ?? ''))
const describe = (e) => {
  const out = []
  for (const k of ['name', 'message', 'code', 'severity', 'detail', 'hint', 'where', 'position', 'schema', 'table', 'column', 'constraint', 'routine']) if (e?.[k]) out.push(`${k}: ${redact(e[k])}`)
  if (e?.errors?.length) for (const x of e.errors) out.push(`  - ${redact(x?.code ?? '')} ${redact(x?.message ?? x)}`) // AggregateError (e.g. connection refused)
  if (e?.cause) out.push(`cause: ${redact(e.cause?.message ?? e.cause)}`)
  return out.join('\n') || redact(e)
}

const local = readMigrationFiles({ migrationsFolder: folder })
const pool = new pg.Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 20_000 })
let exit = 0
try {
  const host = new URL(url).hostname
  console.log(`Using the pooled Neon endpoint: ${/-pooler/.test(host) ? 'YES' : 'no'}`)
  const c = await pool.connect()
  try {
    const v = await c.query('select current_user as u, current_database() as d, version() as v, current_setting(\'lock_timeout\') as lt, current_setting(\'statement_timeout\') as st')
    console.log(`Connected as role "${v.rows[0].u}" to database "${v.rows[0].d}". lock_timeout=${v.rows[0].lt} statement_timeout=${v.rows[0].st}`)
    const hist = await c.query('select id, hash, created_at from drizzle.__drizzle_migrations order by created_at')
    console.log(`History rows: ${hist.rows.length}. Latest created_at: ${hist.rows.at(-1)?.created_at}`)
    const have = new Set(hist.rows.map((r) => r.hash))
    const latest = Number(hist.rows.at(-1)?.created_at ?? 0)
    for (const m of local) console.log(`  ${m.folderMillis}  ${m.hash.slice(0, 12)}  statements=${m.sql.length}  ${have.has(m.hash) ? 'recorded' : latest < m.folderMillis ? 'PENDING' : 'NOT RECORDED but older than latest (drizzle would skip it)'}`)
    const stray = [...have].filter((h) => !local.some((m) => m.hash === h))
    if (stray.length) console.log(`WARNING: ${stray.length} recorded hash(es) do not match any local file (a migration file was edited after it ran).`)
    const t = await c.query("select table_name from information_schema.tables where table_schema='public' and table_name in ('admin_accounts','company_event')")
    console.log(`New tables already present: ${t.rows.map((r) => r.table_name).join(', ') || 'none'}`)
    const blockers = await c.query("select pid, state, now() - xact_start as open_for, left(query, 60) as q from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid() and state like 'idle in transaction%'")
    console.log(`Sessions stuck "idle in transaction" (can block DDL): ${blockers.rows.length}`)
    for (const b of blockers.rows) console.log(`  pid ${b.pid} open for ${JSON.stringify(b.open_for)}: ${redact(b.q)}`)
  } finally { c.release() }

  if (apply) {
    console.log('Applying pending migrations in a single transaction (schema changes and history record commit together)...')
    // pool max is 1, so this SET applies to the migration connection: fail fast instead of waiting forever on a lock
    
const migrationClient = await pool.connect();

try {
  await migrationClient.query("SET lock_timeout = '15s'");

  await migrate(drizzle(migrationClient), {
    migrationsFolder: folder
  });
} finally {
  migrationClient.release();
}

    const after = await pool.query('select count(*)::int as n, max(created_at) as latest from drizzle.__drizzle_migrations')
    console.log(`Done. History rows: ${after.rows[0].n}. Latest created_at: ${after.rows[0].latest}`)
  } else {
    console.log('Read-only run finished. Nothing was changed. Use --apply to apply pending migrations.')
  }
} catch (e) {
  console.error('FAILED:\n' + describe(e))
  exit = 1
} finally {
  await pool.end().catch(() => {})
}
process.exit(exit)

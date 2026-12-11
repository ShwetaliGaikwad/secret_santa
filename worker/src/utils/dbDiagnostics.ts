/**
 * Safe database-failure diagnostics. Produces ONLY: error class names, a short error code, and a
 * category from a fixed list. It never returns or logs messages, stacks, URLs, hosts, IPs or SQL, because those
 * can embed credentials, hostnames or user data. Nested `cause` chains are walked defensively.
 */
export type DbFailureCategory =
  | 'authentication_failure' | 'dns_failure' | 'connection_timeout' | 'tls_failure'
  | 'network_rejection' | 'ip_or_access_denied' | 'database_not_found' | 'too_many_connections'
  | 'endpoint_unavailable' | 'websocket_failure' | 'query_error' | 'unknown'

export interface DbDiagnostic { classes: string[]; code: string | null; category: DbFailureCategory }

const SAFE_NAME = /^[A-Za-z][A-Za-z0-9_]{0,40}$/
const SAFE_CODE = /^[A-Za-z0-9_]{2,20}$/

/** Message text is only MATCHED here, never emitted. */
function categorize(code: string | null, text: string): DbFailureCategory {
  const c = code ?? ''
  if (c === '28P01' || c === '28000' || /password authentication|authentication failed|SASL|scram/i.test(text)) return 'authentication_failure'
  if (c === '3D000' || /database .* does not exist/i.test(text)) return 'database_not_found'
  if (c === '53300' || /too many (connections|clients)/i.test(text)) return 'too_many_connections'
  if (c === 'ENOTFOUND' || c === 'EAI_AGAIN' || /getaddrinfo|dns|name not resolved/i.test(text)) return 'dns_failure'
  if (c === 'ETIMEDOUT' || /timed? ?out|timeout/i.test(text)) return 'connection_timeout'
  if (/certificate|ssl|tls|handshake/i.test(text) || c.startsWith('ERR_TLS') || c.startsWith('CERT_') || c === 'DEPTH_ZERO_SELF_SIGNED_CERT') return 'tls_failure'
  if (c === 'ECONNREFUSED' || c === 'ECONNRESET' || c === 'EPIPE' || /connection (refused|reset|terminated)/i.test(text)) return 'network_rejection'
  if (/not allowed|not permitted|ip allow|no pg_hba|forbidden|403/i.test(text) || c === '28000' || c === '42501') return 'ip_or_access_denied'
  if (/endpoint .*(not found|disabled|suspended)|compute|project .*(suspended|quota)/i.test(text)) return 'endpoint_unavailable'
  if (/websocket|ws:|wss:|upgrade|1006|1011/i.test(text)) return 'websocket_failure'
  if (/^[0-9A-Z]{5}$/.test(c)) return 'query_error'
  return 'unknown'
}

export function describeDbError(err: unknown): DbDiagnostic {
  const classes: string[] = []
  let code: string | null = null
  let text = ''
  let cur: unknown = err
  for (let depth = 0; depth < 5 && cur != null; depth++) {
    if (typeof cur === 'object') {
      const o = cur as { name?: unknown; code?: unknown; message?: unknown; cause?: unknown }
      const name = typeof o.name === 'string' && SAFE_NAME.test(o.name) ? o.name : (cur.constructor?.name && SAFE_NAME.test(cur.constructor.name) ? cur.constructor.name : 'Object')
      classes.push(name)
      if (code === null && (typeof o.code === 'string' || typeof o.code === 'number')) {
        const s = String(o.code)
        if (SAFE_CODE.test(s)) code = s
      }
      if (typeof o.message === 'string') text += ' ' + o.message.slice(0, 500)
      cur = o.cause
    } else break
  }
  return { classes, code, category: categorize(code, text) }
}

/** One structured, sanitized line. */
export function logDbFailure(where: string, err: unknown): void {
  const d = describeDbError(err)
  console.error(JSON.stringify({ event: 'db_failure', where, category: d.category, code: d.code, classes: d.classes }))
}

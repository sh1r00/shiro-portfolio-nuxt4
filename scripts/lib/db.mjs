// Shared Turso client for the scripts in this repo.
//
// Eight scripts had their own copy of "parse .env, createClient, convert BigInt" — and tonight I rewrote the
// same inline heredoc six times from the terminal instead of reaching for anything. That is the tell: when the
// same 15 lines are retyped across a session, they belong in one file.
//
// Values are read at call time and never printed. `plain()` exists because libsql returns BigInt for INTEGER
// columns, which JSON.stringify throws on — a footgun that produced a silent "{}" more than once.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient } from '@libsql/client'

export const BACKUP_DIR = resolve(process.cwd(), '..', '.analytics-backups')

/** Parse KEY=value lines (dotenvx files are plain after decryption; quotes stripped). */
export function loadEnv(path = resolve(process.cwd(), '.env')) {
  const env = {}
  let raw
  try {
    raw = readFileSync(path, 'utf8')
  } catch {
    throw new Error(`cannot read ${path} — the DB URL and token live there`)
  }
  for (const line of raw.split('\n')) {
    const s = line.trim()
    if (!s || s.startsWith('#') || !s.includes('=')) continue
    const i = s.indexOf('=')
    env[s.slice(0, i).trim()] = s.slice(i + 1).trim().replace(/^["']|["']$/g, '')
  }
  return env
}

/** Connect using .env, or explicit credentials. Fails loudly rather than silently returning null. */
export function connect({ url, authToken } = {}) {
  const env = url && authToken ? { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: authToken } : loadEnv()
  if (!env.TURSO_DATABASE_URL || !env.TURSO_AUTH_TOKEN) {
    throw new Error('TURSO_DATABASE_URL / TURSO_AUTH_TOKEN missing from .env')
  }
  return createClient({ url: env.TURSO_DATABASE_URL, authToken: env.TURSO_AUTH_TOKEN })
}

/** BigInt → Number, recursively, so results can be JSON.stringify'd. */
export const plain = (rows) =>
  rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'bigint' ? Number(v) : v])))

/** Run a query and return plain rows. */
export async function query(db, sql, args = []) {
  const res = args.length ? await db.execute({ sql, args }) : await db.execute(sql)
  return plain(res.rows)
}

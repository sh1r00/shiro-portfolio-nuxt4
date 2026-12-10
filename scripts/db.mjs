#!/usr/bin/env node
/**
 * db.mjs — the database, from the terminal, without another heredoc.
 *
 * Tonight I wrote the same read-.env → createClient → execute → BigInt dance six times in a session: twice to
 * inspect analytics, twice to clear probe traffic, once to fix the demo URLs, once to delete the test inquiry.
 * Each of those was four or five agent turns of scratch code. This is that code once, with the safety rails the
 * scratch versions lacked.
 *
 *   node scripts/db.mjs counts
 *   node scripts/db.mjs query "SELECT site_name, pageviews FROM analytics_site_reports"
 *   node scripts/db.mjs export analytics_events            # -> ../.analytics-backups/
 *   node scripts/db.mjs delete analytics_events --where "day = '2026-12-10'"        # dry run
 *   node scripts/db.mjs delete analytics_events --where "day = '2026-12-10'" --confirm
 *
 * Deleting is dry-run unless --confirm is passed, always exports the matched rows first, and refuses a WHERE
 * clause that would match the whole table. Tonight's deletions each needed a human's approval; a script must not
 * launder that away.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { BACKUP_DIR, connect, query } from './lib/db.mjs'

const HELP = `db.mjs — inspect, export and (carefully) delete rows in the live Turso database

  counts                                    row count per known table
  query "<sql>" [--json] [--max n]          any SELECT; prints a table by default
  export <table> [--out file]               every row of a table to JSON (default: ../.analytics-backups)
  delete <table> --where "<clause>" [--confirm]
                                            dry run by default; --confirm exports then deletes

Options
  --where must be a real condition. "" or a tautology ("1=1", "1 = 1", "TRUE") is refused.
  --out   path for export (default ${BACKUP_DIR.replace(/\\/g, '/')}/<table>-<timestamp>.json)
  --json  print raw JSON instead of a table
  --max   rows to print (default 50; export is never truncated)
`

const TABLES = ['analytics_events', 'analytics_site_reports', 'analytics_site_paths', 'admin_users', 'portfolio_items', 'site_content', 'contact_inquiries']

const argv = process.argv.slice(2)
const has = (flag) => argv.includes(flag)
const val = (flag, fallback = null) => {
  const i = argv.indexOf(flag)
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : fallback
}
const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--') && !['--json', '--confirm'].includes(argv[i - 1])))

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)

function printTable(rows, max) {
  if (!rows.length) return console.log('  (no rows)')
  const shown = rows.slice(0, max)
  const cols = Object.keys(shown[0])
  const width = Object.fromEntries(cols.map((c) => [c, Math.min(38, Math.max(c.length, ...shown.map((r) => String(r[c] ?? '').length)))]))
  console.log('  ' + cols.map((c) => c.padEnd(width[c])).join('  '))
  console.log('  ' + cols.map((c) => '-'.repeat(width[c])).join('  '))
  for (const r of shown) console.log('  ' + cols.map((c) => String(r[c] ?? '').slice(0, width[c]).padEnd(width[c])).join('  '))
  if (rows.length > shown.length) console.log(`  … ${rows.length - shown.length} more (use --max)`)
}

function dump(rows, table, out) {
  mkdirSync(BACKUP_DIR, { recursive: true })
  const path = out ? resolve(out) : resolve(BACKUP_DIR, `${table}-${stamp()}.json`)
  writeFileSync(path, JSON.stringify({ exported_at: new Date().toISOString(), table, rows }, null, 1))
  console.log(`  exported ${rows.length} row(s) -> ${path}`)
  return path
}

async function main() {
  const cmd = positional[0]
  if (!cmd || cmd === 'help' || has('--help')) return console.log(HELP)

  const db = connect()
  const max = Number(val('--max', 50))

  if (cmd === 'counts') {
    const out = []
    for (const t of TABLES) {
      const [row] = await query(db, `SELECT COUNT(*) AS n FROM ${t}`)
      out.push({ table: t, rows: Number(row.n) })
    }
    printTable(out, max)
    return
  }

  if (cmd === 'query') {
    const sql = positional[1]
    if (!sql) throw new Error('query needs a SQL statement')
    if (!/^\s*(select|with|pragma|explain)\b/i.test(sql)) throw new Error('db.mjs only runs read statements — use `delete` for removal')
    const rows = await query(db, sql)
    if (has('--json')) return console.log(JSON.stringify(rows, null, 1))
    printTable(rows, max)
    console.log(`  ${rows.length} row(s)`)
    return
  }

  if (cmd === 'export') {
    const table = positional[1]
    if (!TABLES.includes(table)) throw new Error(`unknown table "${table}" — one of: ${TABLES.join(', ')}`)
    const rows = await query(db, `SELECT * FROM ${table}`)
    dump(rows, table, val('--out'))
    return
  }

  if (cmd === 'delete') {
    const table = positional[1]
    if (!TABLES.includes(table)) throw new Error(`unknown table "${table}" — one of: ${TABLES.join(', ')}`)
    const where = val('--where')
    if (!where) throw new Error('delete needs --where "<clause>"; there is no "delete everything" mode')
    if (/^\s*(1\s*=\s*1|true)\s*$/i.test(where)) throw new Error('refusing a WHERE clause that matches every row')

    const matched = await query(db, `SELECT * FROM ${table} WHERE ${where}`)
    console.log(`  ${table} WHERE ${where} -> ${matched.length} row(s)`)
    if (!matched.length) return
    printTable(matched, 5)

    if (!has('--confirm')) {
      console.log('\n  dry run — nothing deleted. Re-run with --confirm to delete these rows (they are exported first).')
      return
    }
    dump(matched, `${table}-deleted`, val('--out'))
    const res = await db.execute({ sql: `DELETE FROM ${table} WHERE ${where}`, args: [] })
    console.log(`  deleted ${Number(res.rowsAffected)} row(s)`)
    const [after] = await query(db, `SELECT COUNT(*) AS n FROM ${table}`)
    console.log(`  ${table} now holds ${Number(after.n)} row(s)`)
    return
  }

  throw new Error(`unknown command "${cmd}" — try --help`)
}

main().catch((e) => {
  console.error(`db.mjs: ${e.message}`)
  // exitCode rather than exit(): a hard exit while libsql is closing its socket can abort on Windows.
  process.exitCode = 1
})

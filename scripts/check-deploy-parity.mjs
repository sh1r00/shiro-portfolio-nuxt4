#!/usr/bin/env node
/**
 * check-deploy-parity.mjs — prove that what is LIVE is what is in the repository.
 *
 * Why this exists: twice in one night a "code bug" turned out to be a deployment that never happened.
 *   - Dice Arena was live on a build eleven days older than its own repo: a finished content policy, an
 *     HSTS header and a sitemap sat in code and had never been deployed. Nothing errored.
 *   - marketing-gen's beacon looked broken (0 requests in a real browser). It was not: the build serving
 *     traffic predated the commit that adds the beacon. Pushing an unrelated fix carried that commit
 *     along, and the beacon started working.
 * Both defects were invisible from inside the repo and both were misdiagnosed as code first. A deploy that
 * did not happen, or a commit that never left the laptop, is the failure mode; this asks the outside.
 *
 * Three comparisons per project:
 *   local HEAD  vs  origin HEAD   → a commit that was never pushed (silent, and fatal to "the repo is the
 *                                    source of truth")
 *   origin HEAD vs  live build     → a deploy that never happened (silent; this is the dice-arena case)
 *
 *   node scripts/check-deploy-parity.mjs
 *
 * Needs: git (always), gh (portfolio), wrangler (Pages projects). Projects whose platform exposes no commit
 * metadata are reported UNCHECKED — never silently passed.
 *
 * Exits 1 on any UNPUSHED or BEHIND project.
 */
import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'

const ROOT = process.cwd()
const LIVE_ROOT = process.env.PARITY_ROOT || dirname(ROOT)
const isActions = Boolean(process.env.GITHUB_ACTIONS)

const run = (cmd, args, opts = {}) => {
  try {
    return execFileSync(cmd, args, {
      encoding: 'utf8',
      timeout: 120_000,
      stdio: ['ignore', 'pipe', 'pipe'],
      ...opts,
    }).trim()
  } catch {
    return null
  }
}

// Node refuses to spawn a .cmd shim directly on Windows (EINVAL since the 2024 argv fix), and npx is one
// there. Going through cmd.exe explicitly keeps every argument escaped by Node rather than by a shell.
const npx = (args, cwd) =>
  process.platform === 'win32'
    ? run('cmd.exe', ['/c', 'npx', ...args], { cwd })
    : run('npx', args, { cwd })

// Every ref on origin, so "was this commit pushed at all?" does not depend on which branch the project
// deploys from. Shop Tulu, for instance, deploys from migration/nuxt4 while master keeps moving.
const originShas = (dir) => {
  const raw = run('git', ['-C', dir, 'ls-remote', 'origin']) || ''
  return new Set(raw.split('\n').map((l) => l.split(/\s+/)[0]).filter(Boolean))
}

const short = (sha) => (sha ? String(sha).slice(0, 7) : null)

// dir is relative to the folder that holds every project; kind decides how the live build is identified.
const PROJECTS = [
  { name: 'shiro-portfolio', dir: 'shiro-portfolio', kind: 'worker-ci' },
  { name: 'marketing-gen', dir: 'marketing-gen', kind: 'pages', project: 'marketing-gen' },
  { name: 'shop-tulu', dir: 'Shop-Tulu', kind: 'pages', project: 'shop-tulu' },
  { name: 'trading-bot', dir: 'TradingBot', kind: 'pages', project: 'trading-bot' },
  { name: 'credit-wizard', dir: 'credit-wizard', kind: 'pages', project: 'credit-wizard' },
  { name: 'dice-arena', dir: 'dice-arena-prototype', kind: 'worker-manual' },
  { name: 'mehari-global', dir: 'meti-site', kind: 'render' },
  { name: 'skilled-trades', dir: join('trades-app', 'frontend'), kind: 'vercel' },
]

function liveCommit(p) {
  if (p.kind === 'pages') {
    const raw = npx(['wrangler', 'pages', 'deployment', 'list', '--project-name', p.project, '--json'], join(LIVE_ROOT, p.dir))
    if (!raw) return { error: 'wrangler failed (not signed in?)' }
    try {
      const list = JSON.parse(raw)
      const prod = list.find((d) => String(d.Environment).toLowerCase() === 'production') ?? list[0]
      return prod ? { sha: short(prod.Source), when: prod.Status } : { error: 'no deployments' }
    } catch {
      return { error: 'wrangler returned non-JSON' }
    }
  }
  if (p.kind === 'worker-ci') {
    const raw = run('gh', ['run', 'list', '--workflow=deploy.yml', '--limit', '1', '--json', 'headSha,conclusion,createdAt'])
    if (!raw) return { error: 'gh failed (not signed in?)' }
    try {
      const [last] = JSON.parse(raw)
      if (!last) return { error: 'no workflow runs' }
      return { sha: short(last.headSha), when: last.conclusion, ok: last.conclusion === 'success' }
    } catch {
      return { error: 'gh returned non-JSON' }
    }
  }
  const why = {
    'worker-manual': 'Worker deployed by hand; Cloudflare exposes no commit metadata for a Worker version',
    render: 'Render deploy has no commit query in this script (no API key)',
    vercel: 'Vercel deploy has no commit query in this script (no API key)',
  }[p.kind]
  return { error: 'unchecked — ' + why }
}

const rows = []
const failures = []
let unchecked = 0

for (const p of PROJECTS) {
  const dir = join(LIVE_ROOT, p.dir)
  const localFull = run('git', ['-C', dir, 'rev-parse', 'HEAD'])
  const local = short(localFull)
  const origin = originShas(dir)
  const pushed = localFull ? origin.has(localFull) : false
  const remote = short((run('git', ['-C', dir, 'ls-remote', 'origin', 'HEAD']) || '').split(/\s+/)[0])

  if (!local) {
    rows.push({ name: p.name, local: '—', remote: '—', live: '—', verdict: 'NO REPO' })
    failures.push(`${p.name}: ${dir} is not a git repository`)
    continue
  }

  const live = liveCommit(p)

  let verdict
  if (!origin.size) {
    verdict = 'NO ORIGIN'
    failures.push(`${p.name}: ${dir} has no reachable origin`)
  } else if (!pushed) {
    verdict = 'UNPUSHED'
    failures.push(`${p.name}: local ${local} exists on no origin ref — the commit never left this machine`)
  } else if (p.kind === 'worker-ci' && live.ok === false) {
    verdict = 'DEPLOY FAILED'
    failures.push(`${p.name}: last deploy workflow concluded "${live.when}"`)
  } else if (live.error) {
    verdict = 'UNCHECKED'
    unchecked++
  } else if (live.sha && live.sha !== local) {
    verdict = 'BEHIND'
    failures.push(`${p.name}: live build ${live.sha}, local ${local} — the deploy never happened`)
  } else {
    verdict = 'PASS'
  }

  rows.push({
    name: p.name,
    local,
    remote: remote ?? '—',
    live: live.error ? `— (${live.error.slice(0, 46)})` : `${live.sha ?? '—'}${live.when ? ` · ${live.when}` : ''}`,
    verdict,
  })
}

const pad = (s, n) => String(s).padEnd(n)
console.log('')
console.log(`deploy parity — ${new Date().toISOString().slice(0, 10)}`)
console.log(`root: ${LIVE_ROOT}`)
console.log('')
console.log(`| ${pad('project', 18)} | ${pad('local', 8)} | ${pad('origin', 8)} | ${pad('live build', 50)} | verdict |`)
console.log(`|${'-'.repeat(20)}|${'-'.repeat(10)}|${'-'.repeat(10)}|${'-'.repeat(52)}|---------|`)
for (const r of rows) {
  console.log(`| ${pad(r.name, 18)} | ${pad(r.local, 8)} | ${pad(r.remote, 8)} | ${pad(r.live, 50)} | ${r.verdict} |`)
}

if (unchecked) {
  console.log(`\n${unchecked} project(s) UNCHECKED — their platform exposes no commit to compare. Not a pass.`)
}

if (failures.length) {
  console.log('')
  for (const f of failures) {
    console.log(`  ✗ ${f}`)
    if (isActions) console.log(`::error::${f}`)
  }
  console.log(`\n${failures.length} parity defect(s). What is live is not what is in the repository.\n`)
  process.exit(1)
}

const checked = rows.length - unchecked
console.log(
  checked
    ? `\n${checked} project(s) checked: each is live on the commit it has locally, and that commit is on origin.\n`
    : `\nNothing could be checked: no project exposed a live commit. This is not a pass.\n`,
)

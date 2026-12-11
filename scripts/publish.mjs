#!/usr/bin/env node
/**
 * publish.mjs — gates → commit → push → wait for CI → probe, as one command.
 *
 * This is the sequence every deploy in these sessions has been: run typecheck, run tests, build, `git add` the
 * explicit paths, commit with a message written to a file, push, poll `gh run list` until the workflow finishes,
 * then check the live pages to make sure the deploy actually landed. Six to ten agent turns, every time, with a
 * different transcription slip each time.
 *
 *   node scripts/publish.mjs --paths scripts/probe.mjs --message-file /tmp/msg.txt \
 *     --probe https://shiro-portfolio.rasisg.workers.dev/work/shop-tulu
 *
 * Deliberate limits, because this script pushes:
 *   - paths are explicit and required; there is no "everything" mode and globs are refused (the repo rule is
 *     `git add <paths>`, never -A)
 *   - it never amends, never force-pushes, never rebases
 *   - a failing gate stops before anything is staged; a failing CI run is reported with the failing log tail and
 *     exits non-zero, so a red deploy cannot look green
 *   - --dry-run prints the whole plan and touches nothing
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const HELP = `publish.mjs — gates → commit → push → CI → probe

  publish.mjs --paths <p1,p2> --message-file <file> [options]

Required
  --paths <list>        explicit repo-relative paths (comma separated). Globs and "." are refused.
  --message-file <f>    commit message ("-" reads stdin)

Options
  --gates <list>        npm scripts to run first (default: typecheck,test:unit,build)
  --skip-gates          only when the gates already ran and nothing changed since
  --no-ci               push and stop (default: wait for the run on your commit)
  --workflow <file>     workflow to watch (default: deploy.yml)
  --probe <urls>        comma-separated URLs that must answer <400 after the deploy
  --probe-file <json>   a probe.mjs batch file (expect/absent assertions per URL)
  --dry-run             print the plan, change nothing
  --help
`

const argv = process.argv.slice(2)
const has = (f) => argv.includes(f)
const one = (f, d = null) => {
  const i = argv.indexOf(f)
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d
}
const list = (f, d = []) => {
  const v = one(f)
  return v ? v.split(',').map((s) => s.trim()).filter(Boolean) : d
}

const isWin = process.platform === 'win32'
// git and gh are real executables; npm is a .cmd shim, and Node refuses to spawn one directly since the 2024
// argv fix (EINVAL, with empty stdout and stderr — which is how this script first reported "gate failed" and
// nothing else). Going through cmd.exe explicitly keeps every argument escaped by Node rather than a shell.
const run = (name, args, opts = {}) =>
  execFileSync(name, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 900_000, ...opts }).trim()
const npm = (script) => (isWin ? run('cmd.exe', ['/c', 'npm', 'run', '-s', script]) : run('npm', ['run', '-s', script]))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (s = '') => console.log(s)
const step = (n, s) => log(`\n▸ ${n}. ${s}`)

let exitCode = 0
function fail(msg, detail) {
  log(`\n✗ ${msg}`)
  if (detail && detail.trim()) log(detail.trim().split('\n').slice(-25).join('\n'))
  else log('  (no output captured — if this was a spawn error, the command could not start)')
  exitCode = 1
  return false
}

/**
 * A usage error is not a failed command.
 *
 * `fail()` ends with "(no output captured — if this was a spawn error, the command could not start)", which is
 * exactly right when a gate or a `git` call dies silently and nonsense when the problem is that the arguments
 * were wrong: it reads like a second, unrelated error under the first one.
 */
function usage(msg) {
  log(`\n✗ ${msg}`)
  log('  run with --help to see the accepted form')
  exitCode = 1
  return false
}

async function main() {
  if (!argv.length || has('--help')) {
    log(HELP)
    return
  }

  const paths = list('--paths')

  // A stray positional argument means a flag's value was split on spaces, so everything after the first
  // token was silently dropped. That shipped a broken deploy on 10 Dec 2026: `--paths app/ public/img/ …`
  // staged only `app/`, the components referenced WebP files that were never committed, and every image on
  // the live homepage 404'd. Refuse rather than guess what was meant.
  const KNOWN_VALUE_FLAGS = new Set(['--paths', '--message-file', '--probe', '--base', '--only'])
  const strays = []
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i]
    if (token.startsWith('--')) {
      if (KNOWN_VALUE_FLAGS.has(token)) i += 1 // skip its value
      continue
    }
    strays.push(token)
  }
  if (strays.length) {
    return usage(
      `unexpected argument(s): ${strays.join(' ')}\n` +
        `  --paths takes ONE comma-separated list: --paths "a/b,c/d,e/f"\n` +
        `  (space-separated values are not supported, because the extra tokens are dropped silently)`,
    )
  }
  const messageFile = one('--message-file')
  const gates = list('--gates', ['typecheck', 'test:unit', 'build'])
  const probes = list('--probe')
  const probeFile = one('--probe-file')
  const workflow = one('--workflow', 'deploy.yml')
  const dry = has('--dry-run')

  if (!paths.length) return usage('--paths is required (explicit paths; there is no "add everything" mode)')
  const bad = paths.filter((p) => p === '.' || p === ':' || p.includes('*') || p === '-A')
  if (bad.length) return usage(`refusing glob/all paths: ${bad.join(', ')} — name the files`)
  // A deleted file is a legitimate thing to publish: `git add` records the removal. So a path is only wrong
  // when it is neither on disk nor in the index — which is what the first version got wrong, refusing to
  // publish the very commit that retired four scripts.
  const tracked = (p) => {
    try {
      run('git', ['ls-files', '--error-unmatch', '--', p])
      return true
    } catch {
      return false
    }
  }
  const missing = paths.filter((p) => !existsSync(resolve(p)) && !tracked(p))
  if (missing.length) return usage(`these paths are neither on disk nor tracked: ${missing.join(', ')}`)

  let message = ''
  if (messageFile === '-') message = readFileSync(0, 'utf8').trim()
  else if (messageFile) {
    if (!existsSync(messageFile)) return usage(`message file not found: ${messageFile}`)
    message = readFileSync(messageFile, 'utf8').trim()
  }
  if (!message) return usage('--message-file is required and must not be empty')

  if (dry) {
    log('DRY RUN — nothing will be changed\n')
    log(`paths     ${paths.join(', ')}`)
    log(`gates     ${has('--skip-gates') ? '(skipped)' : gates.join(' → ')}`)
    log(`message   ${message.split('\n')[0].slice(0, 90)}${message.includes('\n') ? ' …' : ''}`)
    log(`ci         ${has('--no-ci') ? '(not waited for)' : `wait for ${workflow}`}`)
    log(`probes     ${probes.length ? probes.join(', ') : probeFile ? `batch ${probeFile}` : '(none)'}`)
    return
  }

  if (has('--skip-gates')) log('▸ gates skipped (--skip-gates)')
  else {
    for (const g of gates) {
      step(1, `gate: npm run ${g}`)
      const started = Date.now()
      try {
        npm(g)
        log(`  ✓ ${g} (${Math.round((Date.now() - started) / 1000)}s)`)
      } catch (e) {
        return fail(`gate failed: ${g}`, `${e.stdout || ''}${e.stderr || ''}${e.message ? `\n${e.message}` : ''}`)
      }
    }
  }

  step(2, 'stage')
  for (const p of paths) run('git', ['add', '--', p])
  const staged = run('git', ['diff', '--cached', '--name-only'])
  if (!staged) return fail('nothing staged — are these paths already committed?')
  log(staged.split('\n').map((l) => `  + ${l}`).join('\n'))
  log('  ' + run('git', ['diff', '--cached', '--stat']).split('\n').slice(-1)[0])

  step(3, 'commit')
  const msgPath = resolve(process.env.TEMP || '/tmp', `publish-${Date.now()}.txt`)
  writeFileSync(msgPath, `${message}\n`)
  try {
    run('git', ['commit', '-q', '-F', msgPath])
  } catch (e) {
    return fail('commit failed', `${e.stdout || ''}${e.stderr || ''}`)
  } finally {
    try {
      unlinkSync(msgPath)
    } catch {
      /* temp file, best effort */
    }
  }
  const head = run('git', ['rev-parse', '--short', 'HEAD'])
  log(`  ✓ ${head}`)

  step(4, 'push')
  try {
    log(`  ${run('git', ['push']) || 'pushed'}`)
  } catch (e) {
    return fail('push failed', `${e.stdout || ''}${e.stderr || ''}`)
  }

  if (has('--no-ci')) {
    log(`\n✓ pushed ${head} (CI not waited for)`)
    return
  }

  step(5, `wait for ${workflow}`)
  const headFull = run('git', ['rev-parse', 'HEAD'])
  const deadline = Date.now() + 12 * 60_000
  let result = null
  while (Date.now() < deadline) {
    try {
      const runs = JSON.parse(
        run('gh', ['run', 'list', '--workflow', workflow, '--limit', '5', '--json', 'databaseId,status,conclusion,headSha']),
      )
      const mine = runs.find((r) => r.headSha === headFull)
      if (mine) {
        if (mine.status === 'completed') {
          result = mine
          break
        }
        log(`  … ${mine.status}`)
      }
    } catch (e) {
      log(`  (gh: ${String(e.message).split('\n')[0]})`)
    }
    await sleep(10_000)
  }
  if (!result) return fail(`CI did not finish within 12 minutes (workflow ${workflow})`)

  if (result.conclusion !== 'success') {
    let slug = 'unknown/repo'
    try {
      slug = run('gh', ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner'])
    } catch {
      /* keep the fallback */
    }
    let tail = ''
    try {
      tail = run('gh', ['run', 'view', String(result.databaseId), '--log-failed'])
    } catch (e) {
      tail = `${e.stdout || ''}${e.stderr || ''}`
    }
    return fail(`CI concluded ${result.conclusion} — https://github.com/${slug}/actions/runs/${result.databaseId}`, tail)
  }
  log(`  ✓ run ${result.databaseId} succeeded`)

  if (probes.length || probeFile) {
    step(6, 'probe the live site')
    try {
      if (probeFile) {
        log(run(process.execPath, ['scripts/probe.mjs', '--batch', probeFile]))
      } else {
        for (const url of probes) log(run(process.execPath, ['scripts/probe.mjs', url, '--status', '200']))
      }
    } catch (e) {
      return fail('probe failed — the deploy is live but the pages do not say what was shipped', `${e.stdout || ''}${e.stderr || ''}`)
    }
  }

  log(`\n✓ published ${head}`)
}

main()
  .then(() => {
    process.exitCode = exitCode
  })
  .catch((e) => {
    console.error(`publish.mjs: ${e.message}`)
    process.exitCode = 1
  })

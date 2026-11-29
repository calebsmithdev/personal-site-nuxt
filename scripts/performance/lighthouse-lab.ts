import { execFile, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import { createLabServer } from './serve-article-lcp.ts'

const lighthouseVersion = '13.5.0'
const server = 'article-lcp baseline Brotli'
const defaultRoutes = ['/', '/blog/', '/blog/hiding-field-labels-with-advanced-custom-fields-acf/']
const presets = ['mobile', 'desktop'] as const
const categories = [
  ['Perf', 'performance'],
  ['A11y', 'accessibility'],
  ['BP', 'best-practices'],
  ['SEO', 'seo']
] as const
const audits = [
  ['LCP (ms)', 'largest-contentful-paint'],
  ['TBT (ms)', 'total-blocking-time'],
  ['CLS', 'cumulative-layout-shift'],
  ['FCP (ms)', 'first-contentful-paint'],
  ['Transfer (B)', 'total-byte-weight']
] as const
const columns = [...categories, ...audits]

type Metrics = Record<(typeof columns)[number][1], number>
interface Target { route: string, preset: typeof presets[number] }
interface Measurement extends Target {
  run: number
  report: string
  loadBeforeAudit: number[]
  loadAfterAudit: number[]
  metrics: Metrics
}
interface MedianRow extends Target {
  runs: number
  metrics: Metrics
}
interface Results {
  lighthouseVersion: string
  chromeVersion: string
  server: string
  loadRange: [number, number]
  rows: MedianRow[]
}

export function parseLabArgs(args: string[]) {
  if (args[0] === 'compare') {
    const [, before, after] = args
    if (args.length !== 3 || !before || !after) throw new Error('Usage: compare <before-directory> <after-directory>')
    return { command: 'compare', before, after } as const
  }

  const { values, positionals } = parseArgs({
    args, allowPositionals: true, options: { runs: { type: 'string', default: '3' } }
  })
  const [directory, ...overrides] = positionals
  if (!directory) throw new Error('Usage: <output-directory> [--runs <count>] [/<route> ...]')
  const runs = Number(values.runs)
  if (!values.runs || !/^\d+$/.test(values.runs) || !Number.isSafeInteger(runs) || runs < 1) {
    throw new Error('--runs must be a positive integer')
  }
  const routes = overrides.length ? overrides : defaultRoutes
  for (const route of routes) {
    if (!route.startsWith('/') || new URL(route, 'http://localhost').href !== `http://localhost${route}`
      || /[?#|]/.test(route)) {
      throw new Error(`Expected a local, URL-encoded path: ${route}`)
    }
  }
  if (new Set(routes).size !== routes.length) throw new Error('Routes must be unique')
  return { command: 'measure', directory, runs, routes } as const
}

export function aggregate(samples: Pick<Measurement, 'route' | 'preset' | 'metrics'>[]): MedianRow[] {
  const groups = Map.groupBy(samples, ({ route, preset }) => JSON.stringify([route, preset]))
  return Array.from(groups.values(), (group) => {
    const { route, preset } = group[0]!
    const metrics = Object.fromEntries(columns.map(([, key]) => {
      const sorted = group.map(row => row.metrics[key]).sort((a, b) => a - b)
      const lower = sorted[Math.floor((sorted.length - 1) / 2)]!
      const upper = sorted[Math.floor(sorted.length / 2)]!
      return [key, (lower + upper) / 2]
    })) as Metrics
    return { route, preset, runs: group.length, metrics }
  })
}

function formatMetric(row: MedianRow, label: string, key: keyof Metrics) {
  const value = row.metrics[key]
  if (label === 'CLS') return value.toFixed(4)
  const isScore = categories.some(([, category]) => category === key)
  return (isScore ? value * 100 : value).toFixed(0)
}

function table(rows: string[][]) {
  const header = ['Route', 'Preset', 'Runs', ...columns.map(([label]) => label)]
  return [header, header.map(() => '---'), ...rows].map(row => `| ${row.join(' | ')} |`).join('\n')
}

function describe(result: Results) {
  const [min, max] = result.loadRange
  return `Lighthouse ${result.lighthouseVersion} · Chrome ${result.chromeVersion} · ${result.server} · 1-minute load avg ${min.toFixed(2)}–${max.toFixed(2)}`
}

export function renderSummary(result: Results) {
  const rows = result.rows.map(row => [
    row.route, row.preset, String(row.runs), ...columns.map(([label, key]) => formatMetric(row, label, key))
  ])
  return `# Lighthouse lab medians\n\n${describe(result)}\n\n${table(rows)}\n`
}

export function renderComparison(before: Results, after: Results) {
  for (const key of ['lighthouseVersion', 'chromeVersion', 'server'] as const) {
    if (before[key] !== after[key]) throw new Error(`Cannot compare results with different ${key} values`)
  }
  const byTarget = (rows: MedianRow[]) => new Map(rows.map(row => [JSON.stringify([row.route, row.preset]), row]))
  const earlier = byTarget(before.rows)
  const later = byTarget(after.rows)
  const rows = Array.from(new Set([...earlier.keys(), ...later.keys()]), (target) => {
    const a = earlier.get(target)
    const b = later.get(target)
    const { route, preset } = (a ?? b)!
    const change = (format: (row: MedianRow) => string) => `${a ? format(a) : '—'} → ${b ? format(b) : '—'}`
    return [route, preset, change(row => String(row.runs)),
      ...columns.map(([label, key]) => change(row => formatMetric(row, label, key)))]
  })
  return `Before: ${describe(before)}\n\nAfter: ${describe(after)}\n\n${table(rows)}\n`
}

interface LighthouseReport {
  lighthouseVersion: string
  runtimeError?: unknown
  audits: Record<string, { numericValue?: number }>
  categories: Record<string, { score: number | null }>
}

function readMetrics(report: LighthouseReport): Metrics {
  if (report.lighthouseVersion !== lighthouseVersion) throw new Error(`Expected Lighthouse ${lighthouseVersion}`)
  if (report.runtimeError) throw new Error(JSON.stringify(report.runtimeError))
  const entries = [
    ...categories.map(([, key]) => [key, report.categories[key]?.score] as const),
    ...audits.map(([, key]) => [key, report.audits[key]?.numericValue] as const)
  ]
  for (const [key, value] of entries) {
    if (!Number.isFinite(value)) throw new Error(`Missing or invalid Lighthouse metric: ${key}`)
  }
  return Object.fromEntries(entries) as Metrics
}

async function writeJson(file: string, data: unknown) {
  await writeFile(file, JSON.stringify(data, null, 2) + '\n')
}

async function measure({ directory, runs, routes }: Extract<ReturnType<typeof parseLabArgs>, { command: 'measure' }>) {
  const cli = process.env.LIGHTHOUSE_CLI
  const chrome = process.env.CHROME_PATH
  if (!cli || !chrome) throw new Error('Set LIGHTHOUSE_CLI and CHROME_PATH')
  const version = execFileSync(process.execPath, [cli, '--version'], { encoding: 'utf8' }).trim()
  if (version !== lighthouseVersion) throw new Error(`Expected Lighthouse ${lighthouseVersion}, found ${version}`)
  const chromeVersion = execFileSync(chrome, ['--version'], { encoding: 'utf8' })
    .match(/\b\d+\.\d+\.\d+\.\d+\b/)?.[0]
  if (!chromeVersion) throw new Error('Could not identify the Chrome version')

  const site = await createLabServer({ root: resolve('.output/public') })
  await mkdir(directory, { recursive: true })
  if ((await readdir(directory)).length) throw new Error('Use an empty output directory')
  // Claim the directory before creating any reports so concurrent runs cannot overwrite them.
  const raw = resolve(directory, 'reports')
  await mkdir(raw)
  site.listen(0, '127.0.0.1')
  try {
    await once(site, 'listening')
    const address = site.address()
    if (!address || typeof address === 'string') throw new Error('Missing lab server TCP address')
    const origin = `http://127.0.0.1:${String(address.port)}`
    const targets = routes.flatMap(route => presets.map(preset => ({ route, preset })))
    const samples: Measurement[] = []
    for (let run = 1; run <= runs; run++) {
      const offset = (run - 1) % targets.length
      for (const target of [...targets.slice(offset), ...targets.slice(0, offset)]) {
        const report = `reports/run-${String(samples.length + 1)}.json`
        console.log(`Run ${String(run)}/${String(runs)} · ${target.preset} · ${target.route}`)
        // Keep one wait per lock and acquire them in the same order as the article LCP lab.
        const audit = await promisify(execFile)('flock', [
          '--close', '-E', '75', '-w', '1800', '/tmp/personal-site-nuxt-issue-validation.lock',
          'flock', '--close', '-E', '75', '-w', '1800', '/tmp/personal-site-nuxt-issue-install.lock',
          // Capture load inside both locks. Pass the audit command as positional arguments.
          'sh', '-c', 'cat /proc/loadavg; "$@" >&2; status=$?; cat /proc/loadavg; exit "$status"', 'lighthouse-lab',
          'timeout', '--kill-after=15s', '300s', process.execPath, cli, origin + target.route,
          ...(target.preset === 'desktop' ? ['--preset=desktop'] : []),
          '--only-categories=performance,accessibility,best-practices,seo',
          '--chrome-flags=--headless=new --no-sandbox',
          '--output=json', `--output-path=${resolve(directory, report)}`, '--quiet'
        ], { env: { ...process.env, CHROME_PATH: chrome } }).catch((error: unknown) => {
          throw new Error(`Audit failed for ${target.preset} ${target.route}. Exit 75 means a lock timed out. ${String(error)}`)
        })
        const [loadBeforeAudit, loadAfterAudit] = audit.stdout.trim().split('\n').map(line =>
          line.split(/\s+/).slice(0, 3).map(Number)
        )
        if (!loadBeforeAudit || !loadAfterAudit) throw new Error('Missing audit load averages')
        const output = JSON.parse(await readFile(resolve(directory, report), 'utf8')) as LighthouseReport
        if (audit.stderr) await writeFile(resolve(directory, report.replace(/\.json$/, '.log')), audit.stderr)
        samples.push({ ...target, run, report, loadBeforeAudit, loadAfterAudit, metrics: readMetrics(output) })
        await writeJson(resolve(directory, 'measurements.json'), { lighthouseVersion, chromeVersion, server, samples })
      }
    }
    const loads = samples.flatMap(sample => [sample.loadBeforeAudit[0]!, sample.loadAfterAudit[0]!])
    const result: Results = {
      lighthouseVersion, chromeVersion, server,
      loadRange: [Math.min(...loads), Math.max(...loads)],
      rows: aggregate(samples)
    }
    await writeJson(resolve(directory, 'medians.json'), result)
    await writeFile(resolve(directory, 'summary.md'), renderSummary(result))
    console.log(renderSummary(result))
  }
  finally {
    site.close()
  }
}

if (import.meta.main) {
  const args = parseLabArgs(process.argv.slice(2))
  if (args.command === 'compare') {
    const readResults = async (directory: string) =>
      JSON.parse(await readFile(resolve(directory, 'medians.json'), 'utf8')) as Results
    const [before, after] = await Promise.all([readResults(args.before), readResults(args.after)])
    process.stdout.write(renderComparison(before, after))
  }
  else {
    await measure(args)
  }
}

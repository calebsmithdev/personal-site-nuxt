import { describe, expect, it } from 'vitest'
import { aggregate, describeAuditExit, parseLabArgs, readMetrics, renderComparison, renderSummary, rotate } from '../../scripts/performance/lighthouse-lab.ts'

const metrics = {
  performance: 0.99,
  accessibility: 1,
  'best-practices': 0.96,
  seo: 1,
  'largest-contentful-paint': 1000,
  'total-blocking-time': 20,
  'cumulative-layout-shift': 0.001,
  'first-contentful-paint': 800,
  'total-byte-weight': 120000
}
const mobile = { route: '/', preset: 'mobile', metrics } as const
const desktop = { ...mobile, preset: 'desktop' } as const
const result = {
  lighthouseVersion: '13.5.0',
  chromeVersion: '156.0.8078.4',
  server: 'article-lcp baseline Brotli',
  loadRange: [1, 2] as [number, number],
  rows: aggregate([mobile, desktop])
}

describe('Lighthouse lab arguments', () => {
  it('defaults to three runs of the home, blog, and ACF article routes', () => {
    expect(parseLabArgs(['results'])).toEqual({
      command: 'measure', directory: 'results', runs: 3,
      routes: ['/', '/blog/', '/blog/hiding-field-labels-with-advanced-custom-fields-acf/']
    })
  })

  it('accepts a run count and replaces the route list', () => {
    expect(parseLabArgs(['results', '--runs=2', '/blog/'])).toEqual({
      command: 'measure', directory: 'results', runs: 2, routes: ['/blog/']
    })
    expect(parseLabArgs(['compare', 'before', 'after'])).toEqual({ command: 'compare', before: 'before', after: 'after' })
  })

  it.each([
    [], ['compare', 'before'], ['results', '--runs=0'], ['results', '--runs=1.5'],
    ['results', '//example.com/'], ['results', '/blog/?query'], ['results', '/', '/']
  ].map(args => ({ args })))('rejects invalid arguments $args', ({ args }) => {
    expect(() => parseLabArgs(args)).toThrow()
  })
})

describe('Lighthouse lab reports', () => {
  it('uses the middle value for odd groups and averages the middle pair for even groups', () => {
    const sample = (lcp: number) => ({ ...mobile, metrics: { ...metrics, 'largest-contentful-paint': lcp } })
    const before = aggregate([sample(1400), desktop, sample(800)])
    const after = aggregate([sample(2000), sample(1400), sample(800), { ...desktop, route: '/blog/' }])
    expect(before).toEqual([
      { ...sample(1100), runs: 2 },
      { ...desktop, runs: 1 }
    ])
    expect(after.map(row => [row.route, row.preset, row.metrics['largest-contentful-paint']])).toEqual([
      ['/', 'mobile', 1400],
      ['/blog/', 'desktop', 1000]
    ])
  })

  it('renders tool versions, load range, and all metrics with the right units', () => {
    const summary = renderSummary(result)
    expect(summary).toContain('Lighthouse 13.5.0 · Chrome 156.0.8078.4')
    expect(summary).toContain('1-minute load avg 1.00–2.00')
    expect(summary).toContain('| Perf | A11y | BP | SEO | LCP (ms) | TBT (ms) | CLS | FCP (ms) | Transfer (B) |')
    expect(summary).toContain('| / | mobile | 1 | 99 | 100 | 96 | 100 | 1000 | 20 | 0.0010 | 800 | 120000 |')
  })

  it('matches route and preset even when rows move, and displays missing targets', () => {
    const nextMobile = { ...mobile, metrics: { ...metrics, performance: 1, 'largest-contentful-paint': 900 } }
    const after = { ...result, rows: aggregate([{ ...desktop, route: '/blog/' }, nextMobile]) }
    const comparison = renderComparison(result, after)
    expect(comparison).toContain('| / | mobile | 1 → 1 | 99 → 100 | 100 → 100 | 96 → 96 | 100 → 100 | 1000 → 900 |')
    expect(comparison).toContain('| / | desktop | 1 → — |')
    expect(comparison).toContain('| /blog/ | desktop | — → 1 |')
  })

  it.each(['lighthouseVersion', 'chromeVersion', 'server'] as const)('rejects a change in %s', (key) => {
    expect(() => renderComparison(result, { ...result, [key]: 'different' })).toThrow(key)
  })
})

describe('Lighthouse lab audits', () => {
  const report = {
    lighthouseVersion: '13.5.0',
    categories: Object.fromEntries(['performance', 'accessibility', 'best-practices', 'seo'].map(key => [key, { score: metrics[key as keyof typeof metrics] }])),
    audits: Object.fromEntries(Object.entries(metrics).slice(4).map(([key, numericValue]) => [key, { numericValue }]))
  }

  it('reads every category score and audit value', () => {
    expect(readMetrics(report)).toEqual(metrics)
  })

  it.each([
    ['a different Lighthouse version', { ...report, lighthouseVersion: '12.6.1' }, 'Expected Lighthouse 13.5.0'],
    ['a runtime error', { ...report, runtimeError: { code: 'NO_FCP' } }, 'NO_FCP'],
    ['a null category score', { ...report, categories: { ...report.categories, seo: { score: null } } }, 'seo'],
    ['a missing audit value', { ...report, audits: { ...report.audits, 'total-blocking-time': {} } }, 'total-blocking-time']
  ])('rejects %s', (_, invalid, message) => {
    expect(() => readMetrics(invalid)).toThrow(message)
  })

  it('rotates the audit order by one target each run', () => {
    expect([1, 2, 3, 4].map(run => rotate(['a', 'b', 'c'], run).join(''))).toEqual(['abc', 'bca', 'cab', 'abc'])
  })

  it('names lock and audit timeouts', () => {
    expect(describeAuditExit(75)).toContain('lock')
    expect(describeAuditExit(124)).toContain('300s')
    expect(describeAuditExit(1)).toBe('exit 1')
    expect(describeAuditExit('SIGKILL')).toBe('signal SIGKILL')
  })
})

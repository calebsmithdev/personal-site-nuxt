import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { after, test } from 'node:test'
import { Window } from 'happy-dom'

const window = new Window({
  settings: {
    enableCSSFileLoading: false,
    disableJavaScriptFileLoading: true,
    enableJavaScriptEvaluation: false,
    enableIframePageLoading: false
  }
})
const parser = new window.DOMParser()
after(() => window.happyDOM.close())

const outputDirectory = new URL('../../.output/public/', import.meta.url)
const pages = (await readdir(outputDirectory, { recursive: true }))
  .filter(file => file.endsWith('.html'))
  .sort()

// Browsers and crawlers ignore document metadata placed in <body>. Links that the
// HTML standard marks body-ok (stylesheets, preloads, prefetches) may stay there.
const bodyOkLinks = new Set(['stylesheet', 'preload', 'prefetch', 'modulepreload', 'dns-prefetch', 'preconnect', 'prerender', 'pingback'])

await test('generated output includes HTML pages', () => {
  assert.ok(pages.length > 0, 'Expected generated HTML in .output/public')
})

for (const page of pages) {
  await test(`${page} keeps document metadata in the head`, async () => {
    const document = parser.parseFromString(await readFile(new URL(page, outputDirectory), 'utf8'), 'text/html')
    const misplaced = [...document.body.querySelectorAll('title, base, meta:not([itemprop]), link')]
      .filter(element => element.tagName !== 'LINK'
        || (element.getAttribute('rel') ?? '').toLowerCase().split(/\s+/).some(rel => !bodyOkLinks.has(rel)))
      .map(element => element.outerHTML)
    assert.deepEqual(misplaced, [], `${page} has head-only elements in <body>`)
  })
}

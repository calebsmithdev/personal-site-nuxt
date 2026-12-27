// Run with web-capture.mjs --base <site> --flow test/browser/chloe.test.mjs
// on both desktop and mobile. Static markup alone cannot detect obscured targets.
import assert from 'node:assert/strict'

export default async function checkChloeNavigation({ page, url }) {
  const errors = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  const overview = url('/chloe')
  async function checkLanding(selector) {
    await page.locator(selector).first().waitFor()
    // Allow the site's smooth fragment scroll to finish before measuring.
    await page.waitForTimeout(1000)
    const visible = await page.locator(selector).evaluateAll((elements) => {
      const header = document.querySelector('.chloe header').getBoundingClientRect()
      return elements.length > 0 && elements.every((element) => {
        const rect = element.getBoundingClientRect()
        return rect.top >= header.bottom && rect.bottom <= window.innerHeight
      })
    })
    assert.ok(visible, `${selector} should be visible below the sticky header`)
  }

  await page.goto(overview, { waitUntil: 'networkidle' })
  await page.locator('a[href="#demo"]').click()
  await checkLanding('.switches button')

  const links = page.locator('.recent a[href*="#day-"]')
  assert.equal(await links.count(), 3)
  for (let index = 0; index < 3; index++) {
    await page.goto(overview, { waitUntil: 'networkidle' })
    const link = links.nth(index)
    const target = new URL(await link.getAttribute('href'), overview)
    // Give viewport-triggered payload prefetch time to run before navigation.
    await link.scrollIntoViewIfNeeded()
    await page.waitForLoadState('networkidle')
    await link.click()
    await page.waitForURL(target.href)
    await checkLanding(`${target.hash} time`)
  }
  assert.deepEqual(errors, [])
}

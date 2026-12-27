import { readdir, readFile } from 'node:fs/promises'
import { describe, expect, it, vi } from 'vitest'
import { chloeChangelogSchema } from '../../content.config'

// Nuxt registers the schema converter during module setup. Only the Zod
// validator is needed here, before a Nuxt instance exists.
vi.mock('@nuxt/content', async importOriginal => ({
  ...await importOriginal<typeof import('@nuxt/content')>(),
  defineCollection: (collection: unknown) => collection
}))

describe('Chloe journal', () => {
  it('validates every public day and matches it to its filename', async () => {
    const directory = new URL('../../content/chloe-changelog/', import.meta.url)
    const files = (await readdir(directory)).sort()
    expect(files).toHaveLength(24)
    for (const [index, file] of files.entries()) {
      const source = await readFile(new URL(file, directory), 'utf8')
      // The files use the JSON subset of YAML so validation needs no extra parser.
      const entry = chloeChangelogSchema.parse(JSON.parse(source))
      expect(file).toBe(`${entry.date}.yml`)
      expect(entry.date).toBe(`2026-12-${String(index + 4).padStart(2, '0')}`)
      expect(source).not.toMatch(/https?:|@|#[0-9]+|\b[a-f0-9]{7,40}\b/i)
    }
  })

  it('rejects unpublished fields, empty changes and impossible dates', () => {
    const group = { surface: 'Web', changes: ['A change'] }
    const day = { date: '2026-12-04', summary: 'Day one', groups: [group] }
    expect(chloeChangelogSchema.safeParse({ ...day, internal: 'draft' }).success).toBe(false)
    expect(chloeChangelogSchema.safeParse({ ...day, groups: [{ ...group, changes: [] }] }).success).toBe(false)
    expect(chloeChangelogSchema.safeParse({ ...day, date: '2026-02-30' }).success).toBe(false)
  })
})

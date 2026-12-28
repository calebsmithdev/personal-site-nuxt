import { defineCollection, defineContentConfig, z } from '@nuxt/content'
import { isSocialImageSource } from './app/utils/site'

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
// A site-relative path or absolute https URL, used for the article's social image.
const socialImageSource = z.string().refine(isSocialImageSource, 'Use a path starting with / or an https:// URL')

const note = z.string().trim().min(1)
export const chloeChangelogSchema = z.object({
  date: z.string().date(),
  summary: note,
  groups: z.array(z.object({
    surface: z.enum(['Web', 'iPhone', 'Apple Watch', 'Voice', 'Knowledge', 'Inbox & Proactivity', 'Connectors & Harness']),
    changes: z.array(note).min(1),
    decisions: z.array(note).optional()
  }).strict()).min(1)
}).strict()

export default defineContentConfig({
  collections: {
    chloeChangelog: defineCollection({
      type: 'data',
      source: 'chloe-changelog/*.yml',
      schema: chloeChangelogSchema
    }),
    blog: defineCollection({
      type: 'page',
      source: 'blog/**/*.md',
      schema: z.object({
        title: z.string().min(1),
        description: z.string().min(1),
        date: dateString,
        categories: z.array(z.string().min(1)).min(1),
        image: socialImageSource.optional(),
        imageAlt: z.string().min(1).optional(),
        tags: z.array(z.string()).optional(),
        sitemap: z.object({
          lastmod: dateString
        })
      })
    })
  }
})

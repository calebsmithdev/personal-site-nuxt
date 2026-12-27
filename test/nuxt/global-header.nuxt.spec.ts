import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import GlobalHeader from '../../app/components/GlobalHeader.vue'

describe('GlobalHeader', () => {
  it('links the primary navigation to home, writing and Chloe', async () => {
    const wrapper = await mountSuspended(GlobalHeader, {
      route: '/'
    })
    const linksByText = new Map(
      wrapper.findAll('a').map(link => [link.text(), link.attributes('href')])
    )

    expect(linksByText.get('Chloe')).toBe('/chloe')
    expect(linksByText.get('Home')).toBe('/')
    expect(linksByText.get('Writing')).toBe('/blog')
  })
})

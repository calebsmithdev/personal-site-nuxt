import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it } from 'vitest'
import Demo from '../../app/components/chloe/Demo.vue'

it('lets visitors try and reverse the print club decisions', async () => {
  const wrapper = await mountSuspended(Demo)
  async function click(label: string) {
    const button = wrapper.findAll('button').find(item => item.text() === label)
    if (!button) throw new Error(`Missing button: ${label}`)
    await button.trigger('click')
  }

  await click('Try live voice')
  expect(wrapper.text()).toContain('Found 30 sheets')
  await click('Inbox')
  for (const [action, result] of Object.entries({ Approve: 'Added', Snooze: 'Snoozed', Dismiss: 'Dismissed' })) {
    await click(action)
    expect(wrapper.get('[role="status"]').text()).toContain(result)
    await click('Undo')
  }
  await click('Wiki')
  await click('Verify')
  expect(wrapper.text()).toContain('Verified')
  await click('Revert')
  expect(wrapper.text()).toContain('Unverified')
  await click('Devices')
  await click('Apple Watch')
  await click('Ask what to bring')
  expect(wrapper.text()).toContain('30 sheets')
  await click('iPhone')
  expect(wrapper.text()).toContain('Today')
})

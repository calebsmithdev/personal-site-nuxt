<template>
  <section id="demo" aria-label="Interactive Chloe demo">
    <div class="switches">
      <button
        v-for="(icon, name) in surfaces"
        :key="name"
        type="button"
        :aria-pressed="surface === name"
        @click="surface = name"
      >
        <FaIcon :icon="icon" /> {{ name }}
      </button>
    </div>
    <div class="stage">
      <div class="caption">
        <small>Fictional demo · Print club</small>
        <h2>{{ labels[surface] }}</h2>
        <p>{{ hints[surface] }}</p>
      </div>
      <div v-if="surface === 'Chat'" class="sheet">
        <div class="identity">
          <ChloePortrait width="34" height="34" /> Chloe
        </div>
        <p class="bubble">
          Can we print the posters on Saturday?
        </p>
        <p>The studio is free after 2. I’ll check how much paper we have while we talk.</p>
        <div class="task" role="status">
          <FaIcon :icon="voice ? faCheck : faClock" />
          {{ voice ? 'Found 30 sheets in the supply list' : 'Checking supplies in the background…' }}
        </div>
        <button type="button" @click="voice = !voice">
          <FaIcon :icon="faWaveSquare" />
          {{ voice ? 'End voice demo' : 'Try live voice' }}
        </button>
        <p v-if="voice" class="transcript">
          Live voice · “We’ve got enough for 25 posters and five test prints.”
        </p>
      </div>
      <div v-else-if="surface === 'Inbox'" class="sheet">
        <small>Decision card · Calendar</small>
        <h3>Reserve the studio?</h3>
        <p>Saturday, 2–4 pm · Screen printing</p>
        <p role="status">
          {{ outcome || 'I can add a two-hour block to your calendar.' }}
        </p>
        <div ref="choices" class="controls">
          <button v-if="outcome" type="button" @click="decide('')">
            Undo
          </button>
          <template v-else>
            <button v-for="(result, action) in decisions" :key="action" type="button" @click="decide(result)">
              {{ action }}
            </button>
          </template>
        </div>
      </div>
      <div v-else-if="surface === 'Wiki'" class="sheet">
        <small>Knowledge page</small>
        <h3>Print club</h3>
        <p>Poster size · A3<br>Paper · Warm white, 200 gsm</p>
        <p role="status">
          {{ verified ? 'Verified' : 'Unverified' }} · The drying rack holds 25 prints.
        </p>
        <button type="button" @click="verified = !verified">
          {{ verified ? 'Revert' : 'Verify' }}
        </button>
        <details>
          <summary>Backlinks · 2</summary>
          <p class="sources">
            Studio inventory · Rack capacity<br>Saturday session · Edition of 25
          </p>
        </details>
      </div>
      <div v-else class="devices">
        <div class="controls">
          <button
            v-for="name in devices"
            :key="name"
            type="button"
            :aria-pressed="device === name"
            @click="device = name"
          >
            {{ name }}
          </button>
        </div>
        <div v-if="device === 'iPhone'" class="sheet widget">
          <div class="identity">
            <ChloePortrait width="30" height="30" /> Today
          </div>
          <h3>2 pm · Print club</h3>
          <p>Bring 30 sheets of A3 paper</p>
          <small>1 decision waiting</small>
        </div>
        <div v-else class="watch">
          <small>Smart Stack</small>
          <p aria-live="polite">
            {{ asked ? '30 sheets of A3 paper' : '2 pm · Print club' }}
          </p>
          <button class="ask" type="button" @click="asked = !asked">
            {{ asked ? 'Back' : 'Ask what to bring' }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { faBookOpen, faCheck, faClock, faComment, faInbox, faMobileScreen, faWaveSquare } from '@fortawesome/free-solid-svg-icons'

const surfaces = { Chat: faComment, Inbox: faInbox, Wiki: faBookOpen, Devices: faMobileScreen }
const labels = { Chat: 'Chat & live voice', Inbox: 'Inbox decisions', Wiki: 'A living personal wiki', Devices: 'iPhone & Apple Watch' }
const hints = {
  Chat: 'Switch to a sample voice conversation while Chloe checks a list. The demo uses text and leaves your microphone off.',
  Inbox: 'Decide what happens next. Try a different answer with Undo. Nothing here touches a real calendar.',
  Wiki: 'Check a detail before it becomes a fact. Open the backlinks to see where it came from.',
  Devices: 'Switch from the Today widget to a wrist-sized reminder. Ask Chloe what to pack.'
}
const decisions = { Approve: 'Added to the demo calendar.', Snooze: 'Snoozed until tomorrow morning.', Dismiss: 'Dismissed. The calendar is unchanged.' }
const devices = ['iPhone', 'Apple Watch']
const surface = ref<keyof typeof surfaces>('Chat')
const voice = ref(false)
const outcome = ref('')
const verified = ref(false)
const device = ref('iPhone')
const asked = ref(false)

const choices = useTemplateRef<HTMLDivElement>('choices')
async function decide(result: string) {
  outcome.value = result
  await nextTick()
  choices.value?.querySelector('button')?.focus()
}
</script>

<template>
  <main>
    <section class="intro">
      <ChloePortrait class="portrait" width="200" height="200" />
      <div>
        <h1>Meet Chloe.</h1>
        <p>I’m Caleb. I built Chloe just for me, to keep track of the little things I promise to do in the middle of a conversation.</p>
        <div class="actions">
          <a href="#demo">Try the demo ↓</a>
          <NuxtLink to="/chloe/changelog">Read the changelog →</NuxtLink>
        </div>
      </div>
    </section>
    <ChloeDemo />
    <section class="notes">
      <h2>When should she interrupt?</h2>
      <p>I want a nudge when a plan changes. If nothing needs my attention, Chloe can stay quiet. A daily AI limit puts a ceiling on background checks, and she needs my approval before taking action outside the app.</p>
      <h2>What runs underneath?</h2>
      <p>A local harness routes work between AI providers. Private MCP connectors let Chloe look things up. I can give a Project its own instructions and tools, then teach her a Skill for the parts I keep repeating.</p>
    </section>
    <section class="recent">
      <h2>Latest changes</h2>
      <!-- Load the prerendered document so the dated anchor exists before scrolling. -->
      <NuxtLink
        v-for="day in days"
        :key="day.date"
        external
        no-prefetch
        class="change"
        :to="'/chloe/changelog#day-' + day.date"
      >
        <time :datetime="day.date">{{ dayjs(day.date).format('MMM D') }}</time>
        {{ day.summary }} <span aria-hidden="true">→</span>
      </NuxtLink>
      <NuxtLink class="change" to="/chloe/changelog">Full changelog →</NuxtLink>
    </section>
  </main>
</template>

<script setup lang="ts">
import dayjs from 'dayjs'

definePageMeta({ layout: 'chloe' })
useSiteSeo({ title: 'Chloe', path: '/chloe', description: 'Try a short demo of Chloe, the personal AI assistant I built for myself.' })
const { data: days } = await useAsyncData('chloe-latest', () =>
  queryCollection('chloeChangelog').order('date', 'DESC').select('date', 'summary').limit(3).all())
</script>

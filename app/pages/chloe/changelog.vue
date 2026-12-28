<template>
  <main>
    <div class="journal">
      <h1>Changelog</h1>
      <p>My day-by-day notes on building <NuxtLink to="/chloe">Chloe</NuxtLink>, starting with the latest changes.</p>
    </div>
    <article v-for="day in days" :id="'day-' + day.date" :key="day.date" class="entry">
      <h2>
        <time :datetime="day.date">{{ dayjs(day.date).format('MMMM D, YYYY') }}</time>
        {{ day.summary }}
      </h2>
      <div>
        <section v-for="group in day.groups" :key="group.surface">
          <h3>{{ group.surface }}</h3>
          <p v-for="change in group.changes" :key="change">
            {{ change }}
          </p>
          <p v-for="decision in group.decisions" :key="decision" class="decision">
            <FaIcon :icon="faCodeBranch" /> {{ decision }}
          </p>
        </section>
      </div>
    </article>
  </main>
</template>

<script setup lang="ts">
import { faCodeBranch } from '@fortawesome/free-solid-svg-icons'
import dayjs from 'dayjs'

definePageMeta({ layout: 'chloe' })
useSiteSeo({ title: 'Chloe changelog', path: '/chloe/changelog', description: 'Day-by-day notes on building my personal AI assistant, Chloe.' })
const { data: days } = await useAsyncData('chloe-journal', () =>
  queryCollection('chloeChangelog').order('date', 'DESC').all())
</script>

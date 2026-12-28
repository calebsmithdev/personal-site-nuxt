<template>
  <div class="chloe">
    <header>
      <nav aria-label="Chloe">
        <ChloePortrait width="36" height="36" />
        <NuxtLink to="/chloe">Overview</NuxtLink>
        <NuxtLink to="/chloe/changelog">Changelog</NuxtLink>
        <NuxtLink class="return" to="/">← caleb-smith.dev</NuxtLink>
        <button
          class="theme"
          type="button"
          aria-label="Dark theme"
          :aria-pressed="dark"
          @click="toggle"
        >
          <FaIcon class="moon" :icon="faMoon" />
          <FaIcon class="sun" :icon="faSun" />
        </button>
      </nav>
    </header>
    <slot />
  </div>
</template>

<script setup lang="ts">
import { faMoon, faSun } from '@fortawesome/free-solid-svg-icons'
import '~/assets/css/chloe.css'

const dark = ref(false)
onMounted(() => {
  dark.value = window.matchMedia('(prefers-color-scheme: dark)').matches
  try {
    const saved = localStorage.getItem('chloe-theme')
    if (saved === 'dark' || saved === 'light') dark.value = saved === 'dark'
  }
  catch { /* Storage can be disabled. */ }
})

function toggle() {
  dark.value = !dark.value
  try {
    localStorage.setItem('chloe-theme', dark.value ? 'dark' : 'light')
  }
  catch { /* Keep the in-memory choice. */ }
}

useHead(() => ({
  htmlAttrs: { 'data-chloe': dark.value ? 'dark' : 'light' },
  link: [
    { rel: 'shortcut icon', href: '/favicon.ico' },
    { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicons/favicon-32x32.png' },
    { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicons/favicon-16x16.png' }
  ]
}))
// Establish the palette before the first paint of a direct visit.
if (import.meta.server) {
  useHead({
    script: [{ innerHTML: `(function(){
    var theme
    try { theme = localStorage.getItem('chloe-theme') } catch {}
    document.documentElement.dataset.chloe = theme === 'dark' || theme === 'light'
      ? theme : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })()` }]
  })
}
</script>

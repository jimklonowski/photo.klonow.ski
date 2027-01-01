<template>
  <!-- SuiteApp (base layer) is Nuxt UI's <UApp> plus the theme on <html>. -->
  <SuiteApp>
    <NuxtPage />
  </SuiteApp>
</template>

<script setup lang="ts">
// The page's title and description, and the card a messaging app shows for a link to it:
// useSuiteCard (base layer) writes the tags. One card, since the site is one page; its picture
// is drawn by scripts/make-og.mjs (`pnpm og`) and committed.
useSuiteCard({
  title: 'PhotoCraft · photocraft.klonow.ski',
  description: 'PhotoCraft, the open-source image editor, running entirely in your browser. An independently hosted instance: nothing you open is uploaded, and there is no account.',
  image: '/og/home.png',
  alt: 'PhotoCraft: the open-source image editor, running in your browser. Independently hosted on photocraft.klonow.ski.'
})

useSeoMeta({ ogUrl: suiteUrl(SITE_ID) })
</script>

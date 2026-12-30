<template>
  <!-- SuiteApp (base layer) is Nuxt UI's <UApp> plus the theme on <html>. -->
  <SuiteApp>
    <NuxtPage />
  </SuiteApp>
</template>

<script setup lang="ts">
const title = 'PhotoCraft · photo.klonow.ski'
const description = 'PhotoCraft, the open-source image editor, running entirely in your browser. An independently hosted instance: nothing you open is uploaded, and there is no account.'

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogType: 'website',
  ogUrl: suiteUrl(SITE_ID),
  twitterCard: 'summary'
})
</script>

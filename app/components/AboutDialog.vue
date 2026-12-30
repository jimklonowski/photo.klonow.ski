<template>
  <UModal
    v-model:open="open"
    title="About this site"
    description="An independently hosted instance of PhotoCraft."
    :ui="{ content: 'sm:max-w-xl', body: 'space-y-5' }"
  >
    <template #body>
      <section>
        <TuiHeader
          label="PhotoCraft"
          as="h3"
          fill
        >
          <a
            :href="photocraftReleaseUrl(photocraft.tag)"
            target="_blank"
            rel="noopener"
            class="tui-chip tui-chip-fill"
            :title="`Release notes for ${photocraft.tag}`"
          >{{ photocraft.version }}</a>
        </TuiHeader>
        <p class="mt-2 text-small text-body">
          The editor on this page is PhotoCraft {{ photocraft.version }}, the open-source image
          editor made by the ArtCraft team and the PhotoCraft contributors. It is their official
          web build, released {{ released }} and served here unchanged.
        </p>
        <ul class="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-small">
          <li
            v-for="link in LINKS"
            :key="link.href"
          >
            <a
              :href="link.href"
              target="_blank"
              rel="noopener"
              class="text-accent underline decoration-line-accent underline-offset-4 hover:text-accent-hover"
            >{{ link.label }}</a>
          </li>
        </ul>
      </section>

      <section>
        <TuiHeader
          label="This site"
          as="h3"
          fill
        />
        <p class="mt-2 text-small text-body">
          {{ host }} is run by Jim Klonowski, independently. It is not operated, sponsored or
          endorsed by the ArtCraft team, and it is not an official PhotoCraft or ArtCraft site.
          Problems with the editor itself belong
          <a
            :href="PHOTOCRAFT_ISSUES"
            target="_blank"
            rel="noopener"
            class="text-accent underline decoration-line-accent underline-offset-4 hover:text-accent-hover"
          >upstream</a>; a problem with this site does not.
        </p>
      </section>

      <section>
        <TuiHeader
          label="Privacy"
          as="h3"
          fill
        />
        <p class="mt-2 text-small text-body">
          Everything happens in this browser. An image you open is read from your device, edited
          in this tab's memory, and saved by an ordinary download: it is never sent to this site
          or to anyone else. There is no account, and this page loads no advertising, analytics or tracking scripts. PhotoCraft
          keeps its preferences and presets in this browser's own storage. Links in its Help
          menu open ArtCraft's site, GitHub or Discord, only when you choose them.
        </p>
      </section>

      <section>
        <TuiHeader
          label="License"
          as="h3"
          fill
        />
        <p class="mt-2 text-small text-body">
          PhotoCraft is Copyright © 2026 ArtCraft Team and the PhotoCraft contributors, licensed
          under the MIT License or the Apache License, Version 2.0, at your option. It bundles
          third-party fonts, icons and data under their own licenses. The notices ship with the
          editor, as upstream wrote them:
        </p>
        <ul class="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-small">
          <li
            v-for="notice in PHOTOCRAFT_NOTICES"
            :key="notice.href"
          >
            <a
              :href="notice.href"
              target="_blank"
              class="text-accent underline decoration-line-accent underline-offset-4 hover:text-accent-hover"
            >{{ notice.label }}</a>
          </li>
        </ul>
        <p class="mt-3 text-meta text-muted">
          The ArtCraft name, wordmark and logos are trademarks of the ArtCraft Team, used here
          only to say who makes PhotoCraft. Adobe and Photoshop are trademarks or registered
          trademarks of Adobe Inc. Neither PhotoCraft nor this site is affiliated with,
          sponsored by or endorsed by Adobe Inc.
        </p>
      </section>
    </template>
  </UModal>
</template>

<script setup lang="ts">
// What this site is, whose software it runs, and under what terms: the one place the page says
// so, since the editor fills everything else. The words about trademarks follow upstream's own
// (its README and docs/brand/LICENSE-brand.txt): plain text, no ArtCraft marks.
const open = defineModel<boolean>('open', { default: false })

const { photocraft } = useRuntimeConfig().public
const host = suiteHost(SITE_ID)

// The release's date in UTC, so the server and the browser write the same day.
const released = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' })
  .format(new Date(photocraft.publishedAt))

const LINKS = [
  { label: 'Source on GitHub', href: PHOTOCRAFT_REPO },
  { label: 'Release notes', href: photocraftReleaseUrl(photocraft.tag) },
  { label: 'getartcraft.com', href: PHOTOCRAFT_SITE },
  { label: 'Open the editor by itself', href: EDITOR_PATH }
]
</script>

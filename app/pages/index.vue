<template>
  <div class="flex h-dvh flex-col">
    <SuiteSkipLink>Skip to the editor</SuiteSkipLink>

    <ShellBar
      v-if="barShown"
      :state="state"
      @about="aboutOpen = true"
      @hide="barShown = false"
    />

    <main
      id="main"
      class="relative min-h-0 flex-1 bg-inset"
    >
      <!-- With the bar put away, this tab is the way back to it: a sliver at the top edge, over
           the middle of the editor's menu row, which PhotoCraft leaves empty. -->
      <button
        v-if="!barShown"
        type="button"
        class="absolute top-0 left-1/2 z-10 flex h-2.5 w-14 -translate-x-1/2 cursor-pointer items-center justify-center border border-t-0 border-line-accent bg-raised text-muted opacity-60 transition-[height,opacity] hover:h-5 hover:text-accent hover:opacity-100 focus-visible:h-5 focus-visible:opacity-100"
        aria-label="Show the site bar"
        title="Show the site bar"
        @click="barShown = true"
      >
        <UIcon
          name="i-lucide-chevron-down"
          class="size-3"
        />
      </button>

      <!-- While PhotoCraft downloads and starts. It says so itself in the middle of the frame;
           this is the line of motion that shows something is happening. -->
      <UProgress
        v-if="state === 'loading'"
        size="2xs"
        class="pointer-events-none absolute inset-x-0 top-0 z-10"
        :ui="{ base: 'bg-transparent' }"
        aria-label="Loading PhotoCraft"
      />

      <!-- The editor: upstream's page, same origin, nothing between it and the reader. No
           `sandbox`: it needs its storage (preferences), downloads (Save and Export) and the
           file picker. `allow` is what upstream's embedding guide asks for. -->
      <iframe
        ref="frame"
        :src="EDITOR_PATH"
        title="PhotoCraft image editor"
        allow="fullscreen; clipboard-read; clipboard-write"
        allowfullscreen
        class="absolute inset-0 size-full border-0"
        :class="state === 'missing' && 'invisible'"
      />

      <!-- The frame holds something that is not PhotoCraft (a 404, most likely): nothing in
           there can say so, so the page does. -->
      <div
        v-if="state === 'missing'"
        class="absolute inset-0 flex items-center justify-center overflow-y-auto bg-bg p-4"
        role="alert"
      >
        <UEmpty
          icon="i-lucide-image-off"
          title="The editor did not load"
          description="PhotoCraft's files could not be fetched from this site. Check the connection and try again."
          class="w-full max-w-md border border-dashed border-line-input"
          :ui="{
            root: 'py-8',
            title: 'text-prose font-medium tracking-[0.12em] text-warn uppercase',
            description: 'mt-1.5 text-small text-muted',
            body: 'mt-3'
          }"
        >
          <template #actions>
            <button
              type="button"
              class="tui-btn tui-btn-accent"
              @click="reload"
            >
              ⟳ Retry
            </button>
            <a
              :href="EDITOR_PATH"
              class="tui-btn"
            >Open it directly</a>
          </template>
        </UEmpty>
      </div>
    </main>

    <AboutDialog v-model:open="aboutOpen" />
  </div>
</template>

<script setup lang="ts">
// The whole app: PhotoCraft in a frame that fills the window, under one slim bar that can be
// put away. The editor's own menus, tools and panels are all the interface there is.
const frame = useTemplateRef('frame')
const { state, reload } = useEditorFrame(frame)

const aboutOpen = ref(false)

// Whether the bar is up. A cookie, not localStorage: the server then renders the page the way
// the reader left it, instead of drawing the bar and taking it away again. Read once into a ref
// of the page's own, as the layer does for the mode (useSuiteTheme).
const barCookie = useCookie<'shown' | 'hidden'>('photocraft-bar', {
  maxAge: 60 * 60 * 24 * 365,
  sameSite: 'lax',
  path: '/'
})
const barShown = ref(barCookie.value !== 'hidden')
watch(barShown, (shown) => {
  barCookie.value = shown ? 'shown' : 'hidden'
})

// PhotoCraft is a desktop application: panels, menus, a pointer. It runs on a phone, and the
// page lets it; it says once that a larger screen is what it was made for.
const toast = useToast()
onMounted(() => {
  const KEY = 'klonowski-shell:small-screen-note'
  if (!window.matchMedia('(max-width: 767px)').matches || localStorage.getItem(KEY)) return
  localStorage.setItem(KEY, '1')
  toast.add({
    title: 'Made for a larger screen',
    description: 'PhotoCraft is a desktop editor. It runs here, but its panels and menus want more room and a pointer.',
    icon: 'i-lucide-monitor',
    duration: 12000
  })
})
</script>

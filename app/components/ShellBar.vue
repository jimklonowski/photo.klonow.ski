<template>
  <!-- One row, as low as the suite's type allows: the editor below has menus, an options bar
       and panels of its own, and every pixel here is one it does not get. The row grows with
       the reader's text size (min-h, not h), since its type is on the ramp. -->
  <header class="shrink-0 border-b border-line bg-bg pt-[env(safe-area-inset-top)] print:hidden">
    <div class="flex min-h-9 items-center gap-x-3 px-3 py-1">
      <SuiteSwitcher />

      <SuiteWordmark
        :name="SITE_ID"
        class="text-title leading-none"
        domain-class="max-sm:hidden"
      />

      <!-- What the editor is doing, in a word. `status`, so a change is read out; `stopped`
           and `missing` are worth interrupting for. -->
      <p
        class="flex min-w-0 items-center gap-1.5 text-micro font-medium tracking-[0.14em] uppercase"
        :class="status.tone"
        :role="state === 'stopped' || state === 'missing' ? 'alert' : 'status'"
      >
        <span
          class="size-1.5 shrink-0 rounded-full bg-current"
          :class="state === 'loading' && 'animate-pulse'"
          aria-hidden="true"
        />
        <span class="truncate max-sm:sr-only">{{ status.label }}</span>
      </p>

      <p class="ml-auto truncate text-micro tracking-[0.08em] text-faint uppercase max-lg:hidden">
        Independently hosted · PhotoCraft {{ photocraft.version }}
      </p>

      <div class="flex shrink-0 items-center gap-1.5 max-lg:ml-auto">
        <button
          type="button"
          class="tui-btn h-7 px-2.5 py-0"
          @click="emit('about')"
        >
          About
        </button>

        <!-- DARK | PAPER as every app has it, at this bar's height; one button on a phone. -->
        <SuiteModeToggle class="max-sm:hidden [&>button]:h-7 [&>button]:px-2.5" />
        <button
          type="button"
          class="tui-btn size-7 p-0 sm:hidden"
          :aria-label="`Switch to ${mode === 'paper' ? 'dark' : 'paper'}`"
          @click="toggleMode"
        >
          <UIcon
            :name="mode === 'paper' ? 'i-lucide-moon' : 'i-lucide-sun'"
            class="size-3.5"
          />
        </button>

        <UTooltip text="Hide this bar: the editor takes the whole window">
          <button
            type="button"
            class="tui-btn size-7 p-0"
            aria-label="Hide this bar"
            @click="emit('hide')"
          >
            <UIcon
              name="i-lucide-chevron-up"
              class="size-3.5"
            />
          </button>
        </UTooltip>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
// The page's only bar: the way back to the portal, the site's name, what the editor is doing,
// About, the reader's mode, and a button that puts the bar itself away. The suite's own header
// (SuiteHeader) is three times as tall and built around a search field; this app has neither
// the room nor the field, so it sets the same pieces in one low row.
import type { EditorState } from '~/composables/useEditorFrame'

const props = defineProps<{ state: EditorState }>()
const emit = defineEmits<{ about: [], hide: [] }>()

const { photocraft } = useRuntimeConfig().public
const { mode, toggleMode } = useSuiteTheme()

const STATUS: Record<EditorState, { label: string, tone: string }> = {
  loading: { label: 'Loading', tone: 'text-muted' },
  ready: { label: 'Ready', tone: 'text-accent' },
  failed: { label: 'Could not start', tone: 'text-warn' },
  stopped: { label: 'Stopped', tone: 'text-danger' },
  missing: { label: 'Not loaded', tone: 'text-danger' }
}
const status = computed(() => STATUS[props.state])
</script>

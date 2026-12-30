import type { ShallowRef } from 'vue'

/**
 * Where the editor in the frame has got to.
 *
 * - `loading`: the page or its WebAssembly is still on its way.
 * - `ready`: PhotoCraft is running.
 * - `failed`: PhotoCraft ran and could not start (no WebGPU and no WebGL2, most often). It says
 *   so itself, inside the frame.
 * - `stopped`: PhotoCraft was running and its module trapped (out of memory, or a bug). It says
 *   so itself too, with a Reload link.
 * - `missing`: the frame holds something that is not PhotoCraft: a 404, a network error page.
 *   Nothing inside the frame can explain that, so the page around it does.
 */
export type EditorState = 'loading' | 'ready' | 'failed' | 'stopped' | 'missing'

/**
 * Watches PhotoCraft start inside a same-origin frame, without touching it.
 *
 * The release's page (public/editor/index.html) tells its own story in three elements, and
 * upstream's web shell (apps/photocraft-web/src/web.rs) moves them:
 *
 *   #photocraft_canvas    always there: what makes the document PhotoCraft's
 *   #photocraft_loading   removed once the app runs; its content is replaced with the reason
 *                         when the app cannot start (the stalled-download hint, a child of it,
 *                         goes with the rest)
 *   #photocraft_stopped   `hidden` until the module traps
 *
 * This only reads them. If a later release renames one, the worst case is a status that stays
 * on `loading` over an editor that works: nothing here stands between the reader and the app.
 */
export function useEditorFrame(frame: Readonly<ShallowRef<HTMLIFrameElement | null>>) {
  const state = ref<EditorState>('loading')
  let observer: MutationObserver | undefined

  function read(doc: Document): EditorState {
    if (!doc.getElementById('photocraft_canvas')) return 'missing'
    const stopped = doc.getElementById('photocraft_stopped')
    if (stopped && !stopped.hidden) return 'stopped'
    const loading = doc.getElementById('photocraft_loading')
    if (!loading) return 'ready'
    return loading.querySelector('#photocraft_stalled') ? 'loading' : 'failed'
  }

  function settle(next: EditorState) {
    if (next === state.value) return
    const started = state.value === 'loading' && next === 'ready'
    state.value = next
    // Keyboard shortcuts belong to the editor from the first moment, not from the first click.
    // Only when nothing of the page's own has focus: a reader in the About dialog stays there.
    if (started && (!document.activeElement || document.activeElement === document.body)) {
      frame.value?.contentWindow?.focus()
    }
  }

  /**
   * Reads the frame as it is now, and keeps reading as PhotoCraft changes it. `loaded`: the
   * frame has just finished loading something, so what is there is the answer and not a page
   * still arriving.
   */
  function attach(loaded = false) {
    observer?.disconnect()
    const doc = frame.value?.contentDocument
    // A browser's own error page (the network is down) is another origin's: there is no document
    // to read, and after a load there never will be.
    if (!doc) {
      if (loaded) settle('missing')
      return
    }
    // The blank document a frame holds before its first page arrives, or a page half parsed.
    if (!doc.body || doc.location.href === 'about:blank' || (!loaded && doc.readyState === 'loading')) return

    settle(read(doc))
    if (state.value === 'missing') return

    observer = new MutationObserver(() => settle(read(doc)))
    observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] })
  }

  /** Loads the editor again from the start: what RETRY does. */
  function reload() {
    observer?.disconnect()
    state.value = 'loading'
    // Set again rather than reloaded in place: a browser's error page is another origin's, and
    // its `location` cannot be touched from here.
    frame.value?.setAttribute('src', EDITOR_PATH)
  }

  // The frame is in the server's HTML, so it starts loading before this code runs and its
  // `load` event may already have gone by: read it once now, and again whenever it loads.
  const onLoad = () => attach(true)
  onMounted(() => {
    frame.value?.addEventListener('load', onLoad)
    attach()
  })
  onBeforeUnmount(() => {
    frame.value?.removeEventListener('load', onLoad)
    observer?.disconnect()
  })

  return { state: readonly(state), reload }
}

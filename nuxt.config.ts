// photocraft.klonow.ski: PhotoCraft, the open-source image editor, hosted for the browser.
//
// The editor is upstream's own WebAssembly build, unpacked into public/editor/ by
// scripts/photocraft.mjs and served as static files; this app is only the page around it.
// Everything shared with the rest of the suite (modules, theme, fonts, icons, the Cloudflare
// preset, the dev server's host and TLS, lint style) comes from the base layer, the
// @klonowski/base package (github.com/jimklonowski/base.klonow.ski); this file holds only what
// is this app's own.
import lock from './photocraft.lock.json'

export default defineNuxtConfig({
  extends: ['@klonowski/base'],

  devtools: { enabled: true },

  app: {
    head: {
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }]
    }
  },

  // Tailwind, Nuxt UI, then the layer's theme (see the file).
  css: ['~/assets/css/main.css'],

  runtimeConfig: {
    public: {
      /** The PhotoCraft release in public/editor/, from the pin (photocraft.lock.json). Only
       *  these three fields reach the page: the About dialog prints them. */
      photocraft: {
        version: lock.version,
        tag: lock.tag,
        publishedAt: lock.publishedAt
      }
    }
  },

  // Kept equal to wrangler.jsonc compatibility_date.
  compatibilityDate: '2026-10-01'

  // The headers of the editor's files are not route rules here: Cloudflare answers a static file
  // without running the Worker, from public/_headers, which also says why each rule is there.
  // Nitro adds its own rules (the build's hashed files) after ours when it writes the output.
})

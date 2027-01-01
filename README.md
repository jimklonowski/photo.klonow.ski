# photocraft.klonow.ski

[PhotoCraft](https://github.com/storytold/photocraft), the open-source image editor by the
ArtCraft team, hosted for the browser. This is an independently hosted instance: it serves
upstream's official web build unchanged, inside a thin page of this suite's own. It is not
operated, sponsored or endorsed by the ArtCraft team.

Everything a visitor opens is edited in their own browser. There is no upload, no account, no
server-side storage and no database.

## How it is put together

| Part | Where | What it is |
| --- | --- | --- |
| The editor | `public/editor/` (not in git) | PhotoCraft's web release: a Rust program compiled to WebAssembly, with its page and loader. Unpacked from upstream's zip, never edited |
| The pin | `photocraft.lock.json` | The release's version, the zip's SHA-256, and the SHA-256 of every file in it |
| The installer | `scripts/photocraft.mjs` | Downloads, verifies and unpacks a release; restores `public/editor/` from the pin |
| The page | `app/` | One page: a slim bar and a full-window same-origin `<iframe src="/editor/">` |
| The headers | `public/_headers` | Cache rules and content types for the editor's files, in Cloudflare's format |
| The shell | [`@klonowski/base`](https://github.com/jimklonowski/base.klonow.ski) | Theme, fonts, Nuxt UI setup, the Workers preset, lint rules |

The page does not reach into the editor. `app/composables/useEditorFrame.ts` only reads three
elements upstream's page already has (the canvas, the loading message, the "stopped" message)
to show a status in the bar and an error panel when the frame holds something that is not
PhotoCraft. `/editor/` also works by itself, without the page around it.

The bar can be put away (the chevron at its right); a small tab at the top edge brings it back.
The choice is kept in a cookie so the server renders the page the way it was left.

## Commands

| Command | Does |
| --- | --- |
| `pnpm install` | Installs dependencies, the base layer included, then runs `nuxt prepare` |
| `pnpm dev` | Restores the pinned editor if needed, then the dev server on http://localhost:3000 |
| `pnpm check` | Lint, typecheck and tests |
| `pnpm build` | Restores and verifies the pinned editor, then builds for Cloudflare Workers |
| `pnpm preview` | Builds, then runs the Worker locally with wrangler (http://localhost:8787) |
| `pnpm og` | Redraws the link-preview picture, `public/og/home.png` |
| `pnpm update:photocraft` | Installs the latest stable PhotoCraft web release and pins it |
| `pnpm verify:photocraft` | Checks every file in `public/editor/` against the pin |
| `pnpm deploy` | Checks, builds and deploys |

Node 22.22+ or 24.15+ and pnpm, as `package.json` says. `.env.example` lists the optional
variables for a custom dev hostname with TLS.

## Updating PhotoCraft

```sh
pnpm update:photocraft            # the latest stable release
pnpm update:photocraft 0.25.0     # a specific one (or v0.25.0)
pnpm update:photocraft --dry-run  # download and check it, change nothing
```

The script:

1. Finds the release on GitHub. Only stable releases: nightlies and drafts are refused.
2. Downloads `photocraft-web-<version>.zip` and compares its SHA-256 with the release's
   `SHA256SUMS.txt`, and with the digest GitHub records for the file. They must all agree, or
   nothing is installed. (A release with no published checksum is refused unless
   `--allow-unverified` is passed.)
3. Checks that the release can be hosted here, before touching anything:
   - its page asks for every file by relative URL, so it runs under `/editor/`;
   - every part listed in `app/parts.txt` is there;
   - no file is over 25 MiB, Cloudflare's limit for one static asset;
   - every file that `public/_headers` caches for good has a content hash in its name;
   - the license files the About dialog links to are there.
4. Replaces `public/editor/` and rewrites `photocraft.lock.json`.

Then: `pnpm check`, `pnpm preview`, open an image, export it, and commit
`photocraft.lock.json`. That one file is the whole update: `public/editor/` is gitignored, and
`pnpm dev`, `pnpm build` and CI rebuild it from the pin, refusing a download whose SHA-256 is
not the pinned one.

Not installed from the zip: `_headers` and `.htaccess`, upstream's sample server configuration
for other hosts. Everything else is as shipped.

The release's `SHA256SUMS.txt.asc` (a PGP signature) is not checked: upstream does not document
the key for stable releases. The checksum guards against a damaged or swapped download, not
against a compromised upstream release.

## Hosting notes

From upstream's hosting guide (`public/editor/HOSTING.md` after an install) and what was
checked against release 0.25.0:

- **Any path works.** Every URL in the release's page is relative, so it runs from `/editor/`
  as it is. The trailing slash matters; Cloudflare and the dev server both redirect `/editor`
  to `/editor/`.
- **The 25 MiB limit.** The editor's WebAssembly is 106 MiB raw. Upstream ships it gzipped and
  cut into parts of at most 20 MiB (`app/*.part-*`), and a small boot module puts them back
  together in the browser. The largest file is 20 MiB. The installer and a test both fail if a
  file is over the limit.
- **No cross-origin isolation.** PhotoCraft does not use `SharedArrayBuffer`, so there are no
  `Cross-Origin-Opener-Policy` or `Cross-Origin-Embedder-Policy` headers, and none are needed.
- **Content types.** Cloudflare serves `.wasm` as `application/wasm` and `.js` as
  `text/javascript`. The parts are sent as `application/octet-stream`, byte for byte: they are
  gzip already, and the page inflates them.
- **Caching** (`public/_headers`). The files with a content hash in their name (the boot module
  and the parts) are `immutable` for a year. Everything else under `/editor/` keeps Cloudflare's
  default, `max-age=0, must-revalidate`, which is what the guide asks for the files that keep
  their names (`index.html`, `app/photocraft-web.js`, `app/parts.txt`, the snippets). Nuxt's own
  hashed files get their rules from the build, appended to the same file.
- **HTTPS.** WebGPU and the clipboard need a secure context: `https://` or `http://localhost`.
  Without WebGPU the editor falls back to WebGL2 by itself; `/editor/?webgl` and `/editor/?cpu`
  force the fallbacks.
- **The frame.** Same origin and not sandboxed, so the editor has its storage, its downloads
  and the file picker; `allow="fullscreen; clipboard-read; clipboard-write"` as the guide asks.
- **One expected 404.** On start the editor asks for `/editor/fonts/manifest.txt`, an optional
  list of extra fonts a host may serve. There is none here, and the editor carries on with its
  two bundled fonts.

## Privacy and network requests

Measured in Chrome against the production build: every request the page and the editor make
goes to this site's own origin. Nothing else is contacted.

- **The editor's files**, once, then from the browser's cache.
- **No telemetry.** The release has no analytics, crash reporting or update check. The strings
  in its WebAssembly and loader were searched for hosts: the only addresses that are ever
  opened are links in its Help menu and start screen (getartcraft.com, github.com/storytold,
  discord.gg/artcraft), and only when clicked. The rest are XML namespaces and license URLs
  inside file-format code.
- **Images never leave the browser.** Open reads a file from the device; Save and Export are
  downloads made from memory (a `blob:` URL). There is no server route that could receive one:
  the Worker renders one page.
- **Storage.** PhotoCraft keeps its preferences in `localStorage` and its presets in IndexedDB,
  in the visitor's browser. The page sets three cookies of its own: `suite-mode` and
  `suite-scale` (the suite's dark/paper and text size, shared across klonow.ski) and
  `photocraft-bar` (whether the bar is shown).
- **This site's own.** No advertising, no analytics, no tracking scripts; the base layer
  configures none. Fonts and icons are bundled at build time. Cloudflare sees ordinary requests
  for the page and the files, as any host does (`observability` in `wrangler.jsonc` keeps the
  Worker's logs).

## Licensing and branding

PhotoCraft is Copyright (c) 2026 ArtCraft Team and the PhotoCraft contributors, dual-licensed
under MIT or Apache 2.0. Its `LICENSE-MIT`, `LICENSE-APACHE`, `NOTICE` and `ATTRIBUTION.md`
(the third-party fonts, icons and data it bundles) ship in the release, are served with it
under `/editor/`, and are linked from the About dialog. Nothing in the release is modified, so
none of those notices needs amending.

The ArtCraft name, wordmark and logos are trademarks, under a separate brand license
(`docs/brand/LICENSE-brand.txt` upstream) that is not open source. What this site does about it:

- It serves the **official build, unmodified**. The brand license asks for the marks to be
  removed from modified versions; this is not one. If the editor is ever patched or rebuilt
  here, its ArtCraft marks have to go and it can no longer be presented as ArtCraft's.
- The page around the editor uses **no ArtCraft logo**. It names PhotoCraft and the ArtCraft
  team in plain text, to say whose software this is. The favicon, the portal's logo and the
  link-preview picture are this site's own drawing, and none shows a screenshot of the editor.
- The site's **address is the product's name under this suite's own domain**
  (`photocraft.klonow.ski`): it says what runs here, and `klonow.ski` says whose site it is.
  It does not use the ArtCraft name, which the brand license keeps out of any other domain.
  That license does not list PhotoCraft among its marks, but the product's name may still be
  the ArtCraft Team's to control: this is the point to revisit if they ask.
- The About dialog says the site is **independently hosted** and not operated, sponsored or
  endorsed by the ArtCraft team, and carries upstream's own disclaimer that neither PhotoCraft
  nor this site is affiliated with or endorsed by Adobe.

Keep those four true when changing the page.

This repository's own code (the page, the installer) is separate from PhotoCraft and is not
covered by its license.

## Link preview

A link to the site shows a card: the title, a line of description and a 1200 by 630 picture.
`app/app.vue` sets the tags with the layer's `useSuiteCard()`; `scripts/make-og.mjs` draws the
picture with `@klonowski/base/card` (the suite's frame, the site's mark, the words) and writes
`public/og/home.png`, which is committed. Run `pnpm og` after changing the script or the words,
and after a release of the base layer that changes the violet accent: the picture is a file and
does not follow the theme by itself. `fontkit` and `sharp` are dev dependencies for this script
only.

## Deploying

A Cloudflare Worker with static assets (`wrangler.jsonc`): the Worker renders the one page, and
Cloudflare serves everything under `/editor/` itself without running it. No KV, R2, D1 or any
other binding.

```sh
pnpm deploy   # check, build, wrangler deploy
```

The first deploy creates the Worker `photocraft-klonow-ski`; attach the custom domain
`photocraft.klonow.ski` to it in the dashboard, as the other apps have theirs. `workers_dev` and
`preview_urls` are off, so the site exists on that domain only. `compatibility_date` in
`wrangler.jsonc` and `compatibilityDate` in `nuxt.config.ts` are kept equal.

To check a build before deploying: `pnpm preview`, open http://localhost:8787, open an image,
export it. `pnpm exec wrangler deploy --dry-run` builds the upload without sending it.

The portal lists the app: `shared/utils/suiteApps.ts` and `public/logos/photocraft.svg` in
[portal.klonow.ski](https://github.com/jimklonowski/portal.klonow.ski).

## The base layer

The theme, fonts, Nuxt UI setup, Workers preset, lint rules and the shared components
(`SuiteApp`, `SuiteSwitcher`, `SuiteWordmark`, `SuiteModeToggle`, `TuiHeader`) come from
`@klonowski/base`, installed from GitHub at the tag in `package.json`. The app's accent is
`violet` (`app/app.config.ts`). To take a new release of the layer, change the tag and run
`pnpm install`; keep the `overrides` in `pnpm-workspace.yaml` in step with the layer's.

The suite's full header (`SuiteHeader`) is not used: it is three times as tall as this page's
bar and built around a search field, and the editor needs the room. `app/components/ShellBar.vue`
sets the same pieces in one low row.

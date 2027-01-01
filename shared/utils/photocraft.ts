// Where PhotoCraft comes from, and where this site keeps it. The version is not here: it is the
// pin in photocraft.lock.json, which nuxt.config.ts passes to the page as runtime config.

/** This site's subdomain: photocraft.klonow.ski. The product's name under the suite's own
 *  domain: the address says what runs here, and the page says who makes it and that this site is
 *  not theirs. */
export const SITE_ID = 'photocraft'

/** The editor's address on this site: upstream's release, unpacked into public/editor/. The
 *  trailing slash matters: the release's page asks for every file relative to its own address. */
export const EDITOR_PATH = '/editor/'

export const PHOTOCRAFT_REPO = 'https://github.com/storytold/photocraft'
export const PHOTOCRAFT_SITE = 'https://getartcraft.com/apps/photocraft'
export const PHOTOCRAFT_ISSUES = `${PHOTOCRAFT_REPO}/issues`

/** `v0.25.0` → the release's page on GitHub, with its notes. */
export function photocraftReleaseUrl(tag: string): string {
  return `${PHOTOCRAFT_REPO}/releases/tag/${tag}`
}

/** The notices that ship inside the release and are served with it, as upstream wrote them. */
export const PHOTOCRAFT_NOTICES = [
  { label: 'MIT License', href: `${EDITOR_PATH}LICENSE-MIT` },
  { label: 'Apache License 2.0', href: `${EDITOR_PATH}LICENSE-APACHE` },
  { label: 'Notice', href: `${EDITOR_PATH}NOTICE` },
  { label: 'Third-party attribution', href: `${EDITOR_PATH}ATTRIBUTION.md` }
] as const

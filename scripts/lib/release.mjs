// The parts of scripts/photocraft.mjs that touch no network and no disk, so tests/ can hold them
// to their word. Plain JavaScript: node runs this file as it is.
import { createHash } from 'node:crypto'
import { crc32, inflateRawSync } from 'node:zlib'

export const UPSTREAM_REPO = 'storytold/photocraft'

/** Cloudflare refuses any static asset larger than this (Workers and Pages alike). */
export const MAX_ASSET_BYTES = 25 * 1024 * 1024

/**
 * Files of the release that are not installed: sample server configuration for other hosts.
 * Cloudflare reads `_headers` at the root of the site only, and that one is written by the build
 * from the route rules in nuxt.config.ts.
 */
export const SKIPPED_FILES = new Set(['_headers', '.htaccess'])

/**
 * The files public/_headers lets a browser keep for good (`immutable`): everything whose path
 * starts with one of these. Safe only while each such file carries a hash of its contents in its
 * name, which `cachedForGood` and `hasContentHash` let the installer check.
 */
export const IMMUTABLE_PREFIXES = ['photocraft-web-boot-', 'app/photocraft-web-']

export const cachedForGood = path => IMMUTABLE_PREFIXES.some(prefix => path.startsWith(prefix))

/** `photocraft-web-boot-b0f6667c94d60fd_bg.wasm`, `photocraft-web-c8420535a5bee45c.part-aa`. */
export const hasContentHash = path => /-[0-9a-f]{12,}[._]/.test(path.split('/').pop())

/** `v0.25.0` or `0.25.0` → `0.25.0`. Anything that is not a plain release number is refused. */
export function normalizeVersion(input) {
  const version = String(input ?? '').trim().replace(/^v/, '')
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(`"${input}" is not a stable PhotoCraft version (expected something like 0.25.0)`)
  }
  return version
}

export const releaseTag = version => `v${version}`
export const assetName = version => `photocraft-web-${version}.zip`
export const assetUrl = (version, name = assetName(version)) =>
  `https://github.com/${UPSTREAM_REPO}/releases/download/${releaseTag(version)}/${name}`

export function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

/**
 * The checksum a `SHA256SUMS.txt` (the output of `sha256sum`) gives for one file, or null.
 * A line is `<64 hex>  <name>`, the name starred when the file was read as binary.
 */
export function checksumFor(sums, name) {
  for (const line of String(sums).split(/\r?\n/)) {
    const match = /^([0-9a-f]{64})\s+\*?(.+)$/i.exec(line.trim())
    if (match && match[2] === name) return match[1].toLowerCase()
  }
  return null
}

/**
 * Where a zip entry lands under the site, or null for one that is skipped. The release keeps
 * everything in one folder named after itself (`photocraft-web-0.25.0/`), which is dropped.
 * An entry that tries to leave the folder it is extracted into is an error, not a skip.
 */
export function sitePath(entryName, root) {
  const name = entryName.replaceAll('\\', '/')
  if (name.startsWith('/') || /^[a-z]:/i.test(name) || name.split('/').includes('..')) {
    throw new Error(`The archive holds an unsafe path: ${entryName}`)
  }
  if (name.endsWith('/')) return null
  if (!name.startsWith(`${root}/`)) throw new Error(`The archive holds a file outside ${root}/: ${entryName}`)
  const path = name.slice(root.length + 1)
  return SKIPPED_FILES.has(path) ? null : path
}

const EOCD = 0x06054b50
const CENTRAL = 0x02014b50
const LOCAL = 0x04034b50

/**
 * The files of a zip, in the order its directory lists them: `{ name, bytes() }`. Enough of the
 * format for a release archive (stored and deflated entries); what it does not read it refuses,
 * so nothing is extracted on a guess. Each file's CRC-32 is checked as it is read.
 */
export function readZip(zip) {
  let end = zip.length - 22
  while (end >= 0 && zip.readUInt32LE(end) !== EOCD) end--
  if (end < 0) throw new Error('Not a zip archive (no end-of-directory record)')

  const count = zip.readUInt16LE(end + 10)
  let at = zip.readUInt32LE(end + 16)
  if (count === 0xffff || at === 0xffffffff) throw new Error('Zip64 archives are not supported')

  const entries = []
  for (let i = 0; i < count; i++) {
    if (zip.readUInt32LE(at) !== CENTRAL) throw new Error('The zip directory is damaged')
    const flags = zip.readUInt16LE(at + 8)
    const method = zip.readUInt16LE(at + 10)
    const expected = zip.readUInt32LE(at + 16)
    const packed = zip.readUInt32LE(at + 20)
    const size = zip.readUInt32LE(at + 24)
    const nameLength = zip.readUInt16LE(at + 28)
    const extraLength = zip.readUInt16LE(at + 30)
    const commentLength = zip.readUInt16LE(at + 32)
    const attributes = zip.readUInt32LE(at + 38)
    const offset = zip.readUInt32LE(at + 42)
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength)
    at += 46 + nameLength + extraLength + commentLength

    if (flags & 1) throw new Error(`${name} is encrypted`)
    if (method !== 0 && method !== 8) throw new Error(`${name} uses an unsupported compression method (${method})`)
    // The high 16 bits are the Unix mode when the archive was made on one: 0o120000 is a link.
    if (((attributes >>> 16) & 0o170000) === 0o120000) throw new Error(`${name} is a symbolic link`)

    entries.push({
      name,
      size,
      bytes() {
        if (zip.readUInt32LE(offset) !== LOCAL) throw new Error(`${name}: damaged entry`)
        const start = offset + 30 + zip.readUInt16LE(offset + 26) + zip.readUInt16LE(offset + 28)
        const raw = zip.subarray(start, start + packed)
        const data = method === 0 ? raw : inflateRawSync(raw, { maxOutputLength: Math.max(size, 1) })
        if (data.length !== size) throw new Error(`${name}: expected ${size} bytes, found ${data.length}`)
        if (crc32(data) !== expected) throw new Error(`${name}: checksum mismatch inside the archive`)
        return data
      }
    })
  }
  return entries
}

/**
 * URLs in the release's page that would break under a path prefix or call another host: the
 * `src` and `href` attributes and the module imports that are not relative. An empty list means
 * the page can be served from /editor/ as it is.
 */
export function nonRelativeUrls(html) {
  const found = []
  const patterns = [
    /\b(?:src|href)\s*=\s*["']([^"']*)["']/gi,
    /\bfrom\s+["']([^"']+)["']/g,
    /\bmodule_or_path\s*:\s*["']([^"']+)["']/g
  ]
  for (const pattern of patterns) {
    for (const [, url] of html.matchAll(pattern)) {
      // An empty href is the page's own address (its Reload links).
      if (url === '' || url.startsWith('./') || url.startsWith('#')) continue
      if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('/')) found.push(url)
    }
  }
  return found
}

/** The file names `app/parts.txt` lists: the editor's WebAssembly, gzipped and cut up. */
export function listedParts(partsTxt) {
  const lines = String(partsTxt).split(/\r?\n/).map(line => line.trim()).filter(Boolean)
  if (!/^photocraft-parts \d+$/.test(lines[0] ?? '')) throw new Error('app/parts.txt has an unknown format')
  return lines.slice(1)
}

export function formatBytes(bytes) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MiB` : `${Math.ceil(bytes / 1024)} KiB`
}

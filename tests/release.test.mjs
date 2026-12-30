// The installer's own logic (scripts/lib/release.mjs), and the facts the site rests on: the pin,
// and the header rules that have to stay true to it. No network; the release itself is checked
// by `pnpm verify:photocraft`.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { crc32, deflateRawSync } from 'node:zlib'
import {
  IMMUTABLE_PREFIXES, MAX_ASSET_BYTES, assetName, assetUrl, cachedForGood, checksumFor, hasContentHash,
  listedParts, nonRelativeUrls, normalizeVersion, readZip, sitePath
} from '../scripts/lib/release.mjs'

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

/** A zip of the given files, written the way `zip` writes one: enough to read back. */
function makeZip(files, { store = false, mode = 0o100644 } = {}) {
  const locals = []
  const central = []
  let offset = 0
  for (const [name, text] of Object.entries(files)) {
    const data = Buffer.from(text)
    const packed = store ? data : deflateRawSync(data)
    const nameBytes = Buffer.from(name)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(store ? 0 : 8, 8)
    local.writeUInt32LE(crc32(data), 14)
    local.writeUInt32LE(packed.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(nameBytes.length, 26)
    const entry = Buffer.alloc(46)
    entry.writeUInt32LE(0x02014b50, 0)
    entry.writeUInt16LE(store ? 0 : 8, 10)
    entry.writeUInt32LE(crc32(data), 16)
    entry.writeUInt32LE(packed.length, 20)
    entry.writeUInt32LE(data.length, 24)
    entry.writeUInt16LE(nameBytes.length, 28)
    entry.writeUInt32LE((mode << 16) >>> 0, 38)
    entry.writeUInt32LE(offset, 42)
    locals.push(local, nameBytes, packed)
    central.push(entry, nameBytes)
    offset += 30 + nameBytes.length + packed.length
  }
  const directory = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(Object.keys(files).length, 8)
  end.writeUInt16LE(Object.keys(files).length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, directory, end])
}

test('a version is a plain release number, with or without the v', () => {
  assert.equal(normalizeVersion('v0.25.0'), '0.25.0')
  assert.equal(normalizeVersion('0.25.0'), '0.25.0')
  assert.throws(() => normalizeVersion('v0.24.6-nightly.20261228.1.g364af956a07d'), /not a stable/)
  assert.throws(() => normalizeVersion('latest'), /not a stable/)
  assert.throws(() => normalizeVersion('0.25.0/../../x'), /not a stable/)
})

test('the archive is named and fetched by version alone', () => {
  assert.equal(assetName('0.25.0'), 'photocraft-web-0.25.0.zip')
  assert.equal(assetUrl('0.25.0'), 'https://github.com/storytold/photocraft/releases/download/v0.25.0/photocraft-web-0.25.0.zip')
})

test('a checksum is read from SHA256SUMS.txt by exact file name', () => {
  const a = 'a'.repeat(64)
  const b = 'B'.repeat(64)
  const sums = `${a}  photocraft-0.25.0-linux-x86_64.deb\r\n${b} *photocraft-web-0.25.0.zip\n`
  assert.equal(checksumFor(sums, 'photocraft-web-0.25.0.zip'), b.toLowerCase())
  assert.equal(checksumFor(sums, 'photocraft-0.25.0-linux-x86_64.deb'), a)
  assert.equal(checksumFor(sums, 'web-0.25.0.zip'), null)
  assert.equal(checksumFor('not a checksum file', 'photocraft-web-0.25.0.zip'), null)
})

test('a zip is read back byte for byte, deflated or stored', () => {
  const files = { 'site/index.html': '<p>hello</p>'.repeat(500), 'site/app/parts.txt': 'photocraft-parts 1\n', 'site/empty': '' }
  for (const store of [false, true]) {
    const entries = readZip(makeZip(files, { store }))
    assert.deepEqual(entries.map(e => e.name), Object.keys(files))
    for (const entry of entries) assert.equal(entry.bytes().toString(), files[entry.name])
  }
})

test('a damaged or unusual zip is refused, not guessed at', () => {
  const zip = makeZip({ 'site/a.txt': 'some text that is long enough to be worth deflating, some text' }, { store: true })
  const flipped = Buffer.from(zip)
  flipped[40] ^= 0xff
  assert.throws(() => readZip(flipped)[0].bytes(), /checksum mismatch/)
  assert.throws(() => readZip(Buffer.from('not a zip at all, just some bytes')), /Not a zip/)
  assert.throws(() => readZip(makeZip({ 'site/link': 'target' }, { mode: 0o120777 })), /symbolic link/)
})

test('files land under the site, and nothing lands outside it', () => {
  const root = 'photocraft-web-0.25.0'
  assert.equal(sitePath(`${root}/index.html`, root), 'index.html')
  assert.equal(sitePath(`${root}/app/snippets/x/inline0.js`, root), 'app/snippets/x/inline0.js')
  assert.equal(sitePath(`${root}/app/`, root), null)
  // Sample server configuration for other hosts: not installed.
  assert.equal(sitePath(`${root}/_headers`, root), null)
  assert.equal(sitePath(`${root}/.htaccess`, root), null)
  assert.throws(() => sitePath(`${root}/../../etc/passwd`, root), /unsafe/)
  assert.throws(() => sitePath('/etc/passwd', root), /unsafe/)
  assert.throws(() => sitePath('C:\\Windows\\x', root), /unsafe/)
  assert.throws(() => sitePath('elsewhere/index.html', root), /outside/)
})

test('a page that would break under /editor/ is caught', () => {
  const relative = `<script type="module">import init from './boot-abc.js'; await init({ module_or_path: './boot_bg.wasm' })</script>
    <link rel="modulepreload" href="./boot-abc.js"><a href="">Reload</a><a href="#top">Top</a>`
  assert.deepEqual(nonRelativeUrls(relative), [])
  assert.deepEqual(nonRelativeUrls('<script src="/boot.js"></script>'), ['/boot.js'])
  assert.deepEqual(nonRelativeUrls('<link href="https://cdn.example.com/x.css">'), ['https://cdn.example.com/x.css'])
  assert.deepEqual(nonRelativeUrls('<script type="module">import init from "/boot.js"</script>'), ['/boot.js'])
})

test('the parts list is read, and an unknown format is refused', () => {
  assert.deepEqual(listedParts('photocraft-parts 1\nx.part-aa\nx.part-ab\n'), ['x.part-aa', 'x.part-ab'])
  assert.throws(() => listedParts('<!DOCTYPE html>'), /unknown format/)
})

test('only hashed names are cached for good', () => {
  assert.ok(cachedForGood('photocraft-web-boot-b0f6667c94d60fd.js'))
  assert.ok(cachedForGood('photocraft-web-boot-b0f6667c94d60fd_bg.wasm'))
  assert.ok(cachedForGood('app/photocraft-web-c8420535a5bee45c.part-aa'))
  for (const path of ['index.html', 'app/photocraft-web.js', 'app/parts.txt', 'app/snippets/eframe-d31a8450ea12dfc1/inline0.js', 'NOTICE']) {
    assert.ok(!cachedForGood(path), path)
  }
  assert.ok(hasContentHash('photocraft-web-boot-b0f6667c94d60fd_bg.wasm'))
  assert.ok(hasContentHash('app/photocraft-web-c8420535a5bee45c.part-aa'))
  assert.ok(!hasContentHash('app/photocraft-web-latest.js'))
})

test('public/_headers caches exactly the files the installer checks', () => {
  const rules = read('public/_headers').split(/\r?\n/)
  const immutable = rules
    .map((line, i) => (/immutable/.test(line) ? rules[i - 1].trim() : null))
    .filter(Boolean)
  assert.deepEqual(immutable.sort(), IMMUTABLE_PREFIXES.map(prefix => `/editor/${prefix}*`).sort())
  // Nitro appends its own rules unless this file already has a catch-all (`/* `): keep it so.
  assert.ok(!/^\/\* /m.test(read('public/_headers')))
})

test('the pinned release fits the host', () => {
  const lock = JSON.parse(read('photocraft.lock.json'))
  assert.equal(lock.version, normalizeVersion(lock.tag))
  assert.equal(lock.asset, assetName(lock.version))
  assert.equal(lock.url, assetUrl(lock.version))
  assert.match(lock.sha256, /^[0-9a-f]{64}$/)
  for (const [path, file] of Object.entries(lock.files)) {
    assert.ok(file.size <= MAX_ASSET_BYTES, `${path} is over Cloudflare's 25 MiB limit`)
    if (cachedForGood(path)) assert.ok(hasContentHash(path), `${path} is cached for good without a hash in its name`)
  }
  for (const needed of ['index.html', 'app/parts.txt', 'app/photocraft-web.js', 'LICENSE-MIT', 'LICENSE-APACHE', 'NOTICE', 'ATTRIBUTION.md']) {
    assert.ok(lock.files[needed], `${needed} is missing from the release`)
  }
})

test('the link-preview picture is there, and the size the tags say', () => {
  // public/og/home.png, drawn by `pnpm og`; app/app.vue points the page's tags at it.
  const png = readFileSync(new URL('../public/og/home.png', import.meta.url))
  assert.equal(png.toString('latin1', 1, 4), 'PNG')
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630])
  assert.match(read('app/app.vue'), /image: '\/og\/home\.png'/)
})

// Draws the link-preview picture: public/og/home.png, what a messaging app shows beside a link
// to this site. One picture, because the site is one page.
//
//   pnpm og          after a change to this script, to the words, or to the theme
//
// The frame, the colors and the type are the suite's, from the base layer
// (`@klonowski/base/card`; it needs this app's `fontkit` and `sharp`). What is this app's own is
// here: the words, and the site's mark from public/favicon.svg drawn large.
//
// The picture names PhotoCraft in plain type and carries this site's own mark. It must not carry
// an ArtCraft logo, PhotoCraft's icon or a screenshot of the editor: those are upstream's, and a
// card that wore them would read as upstream's own site (README.md, "Licensing and branding").
import { mkdirSync, readFileSync } from 'node:fs'
import { CARD_LEFT, fitSize, mix, setText, suiteCard, suiteColors, suiteMono, writeCard } from '@klonowski/base/card'

const here = path => new URL(`../${path}`, import.meta.url)

const accent = readFileSync(here('app/app.config.ts'), 'utf8').match(/accent:\s*'(\w+)'/)?.[1]
const color = suiteColors(accent)
const mono = suiteMono()

/**
 * The site's mark, as the favicon draws it on a 24-unit grid: a picture between its crop marks.
 * `size` is the edge of that grid in the card's pixels. The picture's own square is tinted, so
 * at this size it reads as a surface and not as an empty frame.
 */
function mark(x, y, size) {
  const k = size / 24
  return `<g transform="translate(${x} ${y}) scale(${k})">`
    + `<path d="M6.6 6.6H17.4V17.4H6.6Z" fill="${mix(color('accent'), color('bg'), 0.14)}"/>`
    + `<path d="M6.6 2.6V17.4H21.4M2.6 6.6H17.4V21.4" fill="none" stroke="${color('accent')}" stroke-width="1.2" stroke-linecap="square" stroke-linejoin="miter"/>`
    + `<path d="M8.8 15.2L11.5 11.3L13.2 13.5L14 12.6L15.2 14.2V15.2Z" fill="${color('accent')}"/>`
    + `<path d="M12.9 8.8H15.2V11.1H12.9Z" fill="${color('hi')}"/>`
    + '</g>'
}

/** The mark's box, and the column left of it that the words may fill. */
const MARK = { x: 760, y: 150, size: 360 }
const COLUMN = MARK.x - CARD_LEFT - 24

const TITLE = 'PhotoCraft'
const LINES = ['The open-source image editor,', 'running in your browser.']

const body = mark(MARK.x, MARK.y, MARK.size)
  + `<rect x="${CARD_LEFT}" y="238" width="56" height="5" fill="${color('accent')}"/>`
  + setText(mono, TITLE, { x: CARD_LEFT, y: 350, size: fitSize(mono, TITLE, 104, COLUMN), fill: color('hi') })
  + LINES.map((line, i) => setText(mono, line, { x: CARD_LEFT, y: 414 + i * 44, size: fitSize(mono, LINES[0], 32, COLUMN), fill: color('dim') })).join('')

const svg = suiteCard({ name: 'photocraft', color, foot: 'Independently hosted \u00B7 nothing leaves your device', body })

mkdirSync(here('public/og/'), { recursive: true })
const size = await writeCard(svg, here('public/og/home.png'))
console.log(`public/og/home.png  ${Math.round(size / 1024)} KB`)

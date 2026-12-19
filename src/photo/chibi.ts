import type { FaceBox } from '../engine/renderer'

/**
 * A Q-style (big head, small body) pixel character dressed like the subject.
 * Nothing of the person's photo is copied into it: we only read a handful of
 * outfit colours (hat or hair, skin, jacket, inner shirt, trousers, shoes) from
 * the parts of their body box where those usually are, then paint our own
 * drawing with them.
 */

export type RGB = [number, number, number]

export interface Outfit {
  hair: RGB
  /** A beanie or cap on top, when the top of the head isn't hair-coloured. */
  hat: RGB | null
  skin: RGB
  top: RGB
  /** Second jacket colour when the jacket is patterned. */
  topAlt: RGB | null
  /** Shirt showing down the middle when the jacket is open. */
  inner: RGB | null
  pants: RGB
  shoes: RGB
}

const INK: RGB = [27, 27, 31]
const dist = (a: RGB, b: RGB) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const shade = (c: RGB, t = 0.28) => mix(c, [12, 12, 20], t)
const light = (c: RGB, t = 0.3) => mix(c, [255, 255, 255], t)
const luma = (c: RGB) => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255

function sat([r, g, b]: RGB) {
  const max = Math.max(r, g, b)
  return max === 0 ? 0 : (max - Math.min(r, g, b)) / max
}

/** Two-colour k-means of a patch: the colours and how much of the patch each covers. */
function clusters(px: RGB[], k = 2): { c: RGB; share: number }[] {
  if (px.length === 0) return []
  const sorted = [...px].sort((a, b) => luma(a) - luma(b))
  const centers: RGB[] = Array.from({ length: k }, (_, i) => [...sorted[Math.floor(((i + 0.5) / k) * sorted.length)]] as RGB)
  const counts = new Array(k).fill(0)
  for (let it = 0; it < 8; it++) {
    const sums = centers.map(() => [0, 0, 0])
    counts.fill(0)
    for (const p of px) {
      let best = 0
      for (let c = 1; c < k; c++) if (dist(p, centers[c]) < dist(p, centers[best])) best = c
      sums[best][0] += p[0]
      sums[best][1] += p[1]
      sums[best][2] += p[2]
      counts[best]++
    }
    centers.forEach((c, i) => {
      if (counts[i]) {
        c[0] = sums[i][0] / counts[i]
        c[1] = sums[i][1] / counts[i]
        c[2] = sums[i][2] / counts[i]
      }
    })
  }
  return centers.map((c, i) => ({ c, share: counts[i] / px.length })).sort((a, b) => b.share - a.share)
}

/** Reads the outfit colours from the photo, using the subject's body box (0..1). */
export function readOutfit(source: HTMLCanvasElement, body: FaceBox, face: FaceBox | null): Outfit {
  const W = source.width
  const H = source.height
  const ctx = source.getContext('2d', { willReadFrequently: true })!
  // Pixels of an area given as fractions of the body box (may reach outside it).
  const grab = (x0: number, x1: number, y0: number, y1: number): RGB[] => {
    const x = Math.max(0, Math.round((body.x + body.width * x0) * W))
    const y = Math.max(0, Math.round((body.y + body.height * y0) * H))
    const w = Math.min(W - x, Math.round(body.width * (x1 - x0) * W))
    const h = Math.min(H - y, Math.round(body.height * (y1 - y0) * H))
    if (w < 1 || h < 1) return []
    const step = Math.max(1, Math.round(Math.sqrt((w * h) / 700)))
    const d = ctx.getImageData(x, y, w, h).data
    const out: RGB[] = []
    for (let j = 0; j < h; j += step)
      for (let i = 0; i < w; i += step) {
        const o = (j * w + i) * 4
        out.push([d[o], d[o + 1], d[o + 2]])
      }
    return out
  }
  // The person's colours in an area: drop what looks like the background just
  // outside the box at the same height (boxes are loose; legs leave gaps).
  const worn = (x0: number, x1: number, y0: number, y1: number, k = 3) => {
    const bg = clusters([...grab(-0.35, -0.05, y0, y1), ...grab(1.05, 1.35, y0, y1)], 3).filter((c) => c.share > 0.1)
    const px = grab(x0, x1, y0, y1)
    const fg = px.filter((p) => bg.every((b) => dist(p, b.c) > 38))
    return clusters(fg.length > px.length * 0.12 ? fg : px, k)
  }

  // Head: the top of the head is a hat or hair.
  const head = worn(0.25, 0.75, 0, 0.06)
  const crown = head[0]?.c ?? ([40, 34, 30] as RGB)
  const hairLike = (c: RGB) => luma(c) < 0.32 && sat(c) < 0.38
  const hat = hairLike(crown) ? null : crown
  const hairPick = head.find((c) => hairLike(c.c) && c.share > 0.1)?.c
  const hair = hat ? (hairPick ?? ([40, 33, 28] as RGB)) : crown

  let skin: RGB = [236, 200, 170]
  const facePx = face
    ? clusters(
        grab(
          (face.x - body.x) / body.width + (face.width / body.width) * 0.3,
          (face.x - body.x) / body.width + (face.width / body.width) * 0.7,
          (face.y - body.y) / body.height + (face.height / body.height) * 0.6,
          (face.y - body.y) / body.height + (face.height / body.height) * 0.9,
        ),
        2,
      )
    : worn(0.4, 0.6, 0.08, 0.15, 2)
  const f = facePx[0]?.c
  // Photos often make skin grey or dim; lean towards a friendly default.
  if (f && f[0] - f[2] > 12 && luma(f) > 0.3) skin = mix(f, skin, 0.35)

  // Jacket: the arms and sides of the chest; the middle shows the shirt when it's open.
  const outer = worn(0.05, 0.4, 0.18, 0.45, 2).concat()
  const outerR = worn(0.6, 0.95, 0.18, 0.45, 2)
  const both = clusters(
    [...outer, ...outerR].flatMap((c) => Array.from({ length: Math.round(c.share * 50) }, () => c.c)),
    2,
  )
  const topColor = both[0]?.c ?? ([90, 90, 100] as RGB)
  const topAlt = both[1] && both[1].share > 0.25 && dist(both[0].c, both[1].c) > 70 ? both[1].c : null
  const mid = worn(0.42, 0.58, 0.22, 0.4)[0]?.c ?? topColor
  const inner = dist(mid, topColor) > 60 && (!topAlt || dist(mid, topAlt) > 60) ? mid : null

  const pants = worn(0.15, 0.85, 0.58, 0.86)[0]?.c ?? ([70, 70, 80] as RGB)
  const shoes = worn(0.1, 0.9, 0.93, 1.0)[0]?.c ?? INK

  // Pixel art reads better a little more colourful than a photo; greys stay grey.
  const pop = (c: RGB): RGB => {
    if (sat(c) < 0.08) return c
    const m = (c[0] + c[1] + c[2]) / 3
    return c.map((x) => Math.max(0, Math.min(255, m + (x - m) * 1.5))) as RGB
  }
  return {
    hair,
    hat: hat && pop(hat),
    skin,
    top: pop(topColor),
    topAlt: topAlt && pop(topAlt),
    inner: inner && pop(inner),
    pants: pop(pants),
    shoes: pop(shoes),
  }
}

/**
 * The character, 32 x 50 px, transparent around it with an ink outline. Drawn
 * from shapes on a small grid, so every outfit gets the same proportions.
 */
export function drawChibi(o: Outfit): HTMLCanvasElement {
  const Wd = 34
  const Ht = 52
  // Each cell: a colour key, so outlines and shading can be worked out afterwards.
  const grid: (RGB | null)[][] = Array.from({ length: Ht }, () => new Array(Wd).fill(null))
  const part: string[][] = Array.from({ length: Ht }, () => new Array(Wd).fill(''))
  const set = (x: number, y: number, c: RGB, p: string) => {
    if (x < 1 || y < 1 || x >= Wd - 1 || y >= Ht - 1) return
    grid[y][x] = c
    part[y][x] = p
  }
  const ox = 1 // left margin for the outline

  // Head: a big round face.
  const hx = 16 + ox
  const hy = 13
  for (let y = 3; y <= 22; y++)
    for (let x = 6; x <= 28; x++) {
      const dx = (x - hx + 0.5) / 10.5
      const dy = (y - hy + 0.5) / 10
      if (dx * dx + dy * dy <= 1) set(x, y, o.skin, 'skin')
    }
  // Hair: the crown, the sides down to the ears, and a jagged fringe.
  for (let y = 2; y <= 22; y++)
    for (let x = 5; x <= 29; x++) {
      const dx = (x - hx + 0.5) / 11.2
      const dy = (y - hy + 0.5) / 10.8
      if (dx * dx + dy * dy > 1) continue
      const fringe = 10 + ((x * 7) % 3 === 0 ? 1 : 0) + (x % 5 === 0 ? 1 : 0)
      const sides = (x <= 8 || x >= 26) && y <= 17
      if (y < fringe || sides) set(x, y, o.hair, 'hair')
    }
  // A beanie over the hair, with a turned-up band.
  if (o.hat) {
    for (let y = 1; y <= 9; y++)
      for (let x = 5; x <= 29; x++) {
        const dx = (x - hx + 0.5) / 11.6
        const dy = (y - 10 + 0.5) / 9.5
        if (dy <= 0 && dx * dx + dy * dy <= 1) set(x, y, o.hat, 'hat')
      }
    for (let x = 5; x <= 29; x++) {
      set(x, 9, shade(o.hat, 0.18), 'hatband')
      set(x, 10, shade(o.hat, 0.18), 'hatband')
    }
  }
  // Eyes: tall and dark with a highlight; cheeks a touch warmer.
  for (const ex of [12 + ox, 20 + ox]) {
    for (let y = 14; y <= 17; y++) {
      set(ex, y, INK, 'eye')
      set(ex + 1, y, INK, 'eye')
    }
    set(ex, 14, [250, 250, 250], 'eye')
    set(ex - 1, 18, mix(o.skin, [235, 120, 120], 0.35), 'skin')
    set(ex + 2, 18, mix(o.skin, [235, 120, 120], 0.35), 'skin')
  }
  set(16 + ox, 19, shade(o.skin, 0.4), 'skin')
  set(17 + ox, 19, shade(o.skin, 0.4), 'skin')

  // Neck.
  for (let x = 15; x <= 18; x++) set(x + ox, 23, shade(o.skin, 0.15), 'skin')

  // Jacket: puffy torso and arms; patterned in blotches when it has two colours.
  // Coarse blotches (2 px cells), like a printed pattern seen from afar.
  const blotch = (x: number, y: number) => {
    const cx = x >> 1
    const cy = y >> 1
    return ((cx * 5 + cy * 3) % 7 < 3 || (cx * 2 + cy) % 5 === 0) && !!o.topAlt
  }
  for (let y = 24; y <= 36; y++) {
    const half = y === 24 ? 6 : 8
    for (let x = 16 - half; x <= 17 + half; x++) set(x + ox, y, blotch(x, y) ? o.topAlt! : o.top, 'top')
  }
  // Arms with hands at the end.
  for (let y = 25; y <= 35; y++) {
    for (const x of [5, 6, 7, 26, 27, 28]) set(x + ox, y, blotch(x, y) ? o.topAlt! : shade(o.top, 0.12), 'arm')
  }
  for (const x of [5, 6, 7, 26, 27, 28]) {
    set(x + ox, 36, o.skin, 'hand')
    set(x + ox, 37, o.skin, 'hand')
  }
  // Open jacket: the shirt down the middle.
  if (o.inner) for (let y = 24; y <= 36; y++) for (let x = 14; x <= 19; x++) set(x + ox, y, o.inner, 'inner')

  // Trousers: two legs, a little wide, with a gap from the knees down.
  for (let y = 37; y <= 46; y++)
    for (let x = 9; x <= 24; x++) {
      if (y >= 40 && (x === 16 || x === 17)) continue
      set(x + ox, y, o.pants, 'pants')
    }
  // Shoes.
  for (let y = 47; y <= 49; y++) {
    for (let x = 7; x <= 15; x++) set(x + ox, y, y === 49 ? light(o.shoes, 0.45) : o.shoes, 'shoes')
    for (let x = 18; x <= 26; x++) set(x + ox, y, y === 49 ? light(o.shoes, 0.45) : o.shoes, 'shoes')
  }

  // Paint: shade the right edge of each part, ink where parts meet and around the figure.
  const canvas = document.createElement('canvas')
  canvas.width = Wd
  canvas.height = Ht
  const g = canvas.getContext('2d')!
  const img = g.createImageData(Wd, Ht)
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= Wd || y >= Ht ? null : grid[y][x])
  const partAt = (x: number, y: number) => (x < 0 || y < 0 || x >= Wd || y >= Ht ? '' : part[y][x])
  const meets = (a: string, b: string) => {
    if (!a || !b || a === b) return false
    const soft = new Set(['eye', 'skin', 'hand', 'hatband', 'hat'])
    if (soft.has(a) && soft.has(b)) return false
    return true
  }
  for (let y = 0; y < Ht; y++)
    for (let x = 0; x < Wd; x++) {
      let c = at(x, y)
      const p = partAt(x, y)
      if (!c) {
        const edge = at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)
        if (!edge) continue
        c = INK
      } else if (p !== 'eye') {
        // A line where two parts meet (from the part below or right), like drawn pixel art.
        if (meets(p, partAt(x, y - 1)) && p !== 'skin') c = shade(c, 0.55)
        // Shade on the right side and the lower edge of each part.
        else if (partAt(x + 1, y) !== p || partAt(x + 2, y) !== p) c = shade(c, 0.22)
        else if (partAt(x - 1, y) !== p) c = light(c, 0.18)
      }
      const off = (y * Wd + x) * 4
      img.data[off] = c[0]
      img.data[off + 1] = c[1]
      img.data[off + 2] = c[2]
      img.data[off + 3] = 255
    }
  g.putImageData(img, 0, 0)
  return canvas
}

/** Outfit colours for the creatures: the jacket, and the liveliest colour worn. */
export function outfitColors(o: Outfit): { main: RGB; accent: RGB } {
  const worn = [o.topAlt, o.inner, o.pants, o.shoes, o.hat].filter((c): c is RGB => !!c && dist(c, o.top) > 50)
  const vivid = worn.sort((a, b) => sat(b) - sat(a))[0]
  return { main: o.top, accent: vivid && sat(vivid) > 0.2 ? vivid : light(o.top, 0.45) }
}

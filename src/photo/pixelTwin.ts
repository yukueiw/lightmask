import type { FaceBox } from '../engine/renderer'
import type { Outline } from '../face/segment'
import { CREATURES, type Creature } from './creatures'

/**
 * 像素分身: a pixel-art copy of the main subject, made from their outline in the
 * photo, standing beside them, with optional pixel creatures coloured from the
 * outfit. Everything is drawn on the device, like the rest of the app.
 */

type RGB = [number, number, number]

export interface Sprite {
  /** The pixel art at 1 px per pixel, with a 1 px outline around it. */
  image: HTMLCanvasElement
  /** Outfit colours for the creatures. */
  main: RGB
  accent: RGB
}

// How tall the twin is, in pixels: enough for a readable outfit, few enough to look pixelated.
const ROWS = 72
const COLORS = 8
const INK: RGB = [27, 27, 31]

const toHex = ([r, g, b]: RGB) => `rgb(${r | 0}, ${g | 0}, ${b | 0})`
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

function hsv([r, g, b]: RGB) {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  let h = 0
  if (d > 0) {
    if (max === r) h = ((g - b) / d + 6) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
  }
  return { h: h * 60, s: max === 0 ? 0 : d / max, v: max / 255 }
}

// Roughly skin: warm, mid saturation, not dark. Left out when picking outfit colours.
const skinLike = (c: RGB) => {
  const { h, s, v } = hsv(c)
  return h < 50 && s > 0.15 && s < 0.65 && v > 0.35
}

// A little more contrast, as pixel art usually has. Colour stays as shot, so
// greys stay grey.
const punch = (c: RGB): RGB => c.map((x) => Math.max(0, Math.min(255, (x - 128) * 1.1 + 128))) as RGB

// Creatures need a mid-tone body so their shading and eyes still show on a black or white outfit.
function midTone(c: RGB): RGB {
  const { v } = hsv(c)
  if (v < 0.32) return mix(c, [255, 255, 255], (0.32 - v) / (1 - v) + 0.08)
  if (v > 0.85) return mix(c, [0, 0, 0], v - 0.8)
  return c
}

/** k-means on the opaque pixels; returns the centres and each pixel's centre. */
function quantize(px: RGB[], k: number): { centers: RGB[]; labels: Int32Array } {
  const byLight = [...px].sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]))
  const centers: RGB[] = Array.from({ length: Math.min(k, px.length) }, (_, i) => [...byLight[Math.floor(((i + 0.5) / k) * byLight.length)]] as RGB)
  const labels = new Int32Array(px.length)
  for (let iter = 0; iter < 10; iter++) {
    const sums = centers.map(() => [0, 0, 0, 0])
    for (let i = 0; i < px.length; i++) {
      let best = 0
      let bestD = Infinity
      for (let c = 0; c < centers.length; c++) {
        const d = (px[i][0] - centers[c][0]) ** 2 + (px[i][1] - centers[c][1]) ** 2 + (px[i][2] - centers[c][2]) ** 2
        if (d < bestD) {
          bestD = d
          best = c
        }
      }
      labels[i] = best
      const s = sums[best]
      s[0] += px[i][0]
      s[1] += px[i][1]
      s[2] += px[i][2]
      s[3]++
    }
    centers.forEach((c, i) => {
      const s = sums[i]
      if (s[3] > 0) {
        c[0] = s[0] / s[3]
        c[1] = s[1] / s[3]
        c[2] = s[2] / s[3]
      }
    })
  }
  return { centers, labels }
}

/** The subject as pixel art, from the untouched photo and their outline. */
export function makeSprite(source: HTMLCanvasElement, outline: Outline, rows = ROWS, colors = COLORS): Sprite | null {
  const W = source.width
  const H = source.height
  const rx = outline.rect.x * W
  const ry = outline.rect.y * H
  const rw = outline.rect.width * W
  const rh = outline.rect.height * H

  // Tighten to where the mask actually is, so the twin is the person, not the crop.
  const probe = document.createElement('canvas')
  const pw = 160
  const ph = Math.max(1, Math.round((pw * rh) / rw))
  probe.width = pw
  probe.height = ph
  const p = probe.getContext('2d', { willReadFrequently: true })!
  p.drawImage(outline.mask, 0, 0, pw, ph)
  const pm = p.getImageData(0, 0, pw, ph).data
  let x0 = pw
  let y0 = ph
  let x1 = -1
  let y1 = -1
  for (let y = 0; y < ph; y++)
    for (let x = 0; x < pw; x++)
      if (pm[(y * pw + x) * 4 + 3] > 127) {
        x0 = Math.min(x0, x)
        x1 = Math.max(x1, x)
        y0 = Math.min(y0, y)
        y1 = Math.max(y1, y)
      }
  if (x1 < 0) return null
  const bx = rx + (x0 / pw) * rw
  const by = ry + (y0 / ph) * rh
  const bw = ((x1 - x0 + 1) / pw) * rw
  const bh = ((y1 - y0 + 1) / ph) * rh

  const cols = Math.max(4, Math.round((rows * bw) / bh))
  // Shrink in two steps so the colours are averaged, not sampled.
  const mid = document.createElement('canvas')
  mid.width = cols * 4
  mid.height = rows * 4
  const m = mid.getContext('2d')!
  m.imageSmoothingQuality = 'high'
  m.drawImage(source, bx, by, bw, bh, 0, 0, mid.width, mid.height)
  const small = document.createElement('canvas')
  small.width = cols
  small.height = rows
  const s = small.getContext('2d', { willReadFrequently: true })!
  s.imageSmoothingQuality = 'high'
  s.drawImage(mid, 0, 0, cols, rows)
  const color = s.getImageData(0, 0, cols, rows).data
  // The mask at the same grid.
  const mx = ((bx - rx) / rw) * outline.mask.width
  const my = ((by - ry) / rh) * outline.mask.height
  const mw = (bw / rw) * outline.mask.width
  const mh = (bh / rh) * outline.mask.height
  m.clearRect(0, 0, mid.width, mid.height)
  m.drawImage(outline.mask, mx, my, mw, mh, 0, 0, mid.width, mid.height)
  s.clearRect(0, 0, cols, rows)
  s.drawImage(mid, 0, 0, cols, rows)
  const alpha = s.getImageData(0, 0, cols, rows).data

  const solid = new Uint8Array(cols * rows)
  const px: RGB[] = []
  const at: number[] = []
  for (let i = 0; i < cols * rows; i++) {
    if (alpha[i * 4 + 3] < 128) continue
    solid[i] = 1
    px.push(punch([color[i * 4], color[i * 4 + 1], color[i * 4 + 2]]))
    at.push(i)
  }
  if (px.length < 20) return null
  const { centers, labels } = quantize(px, colors)
  // Clean up single stray pixels: each takes the colour most of its neighbours have.
  const grid = new Int32Array(cols * rows).fill(-1)
  at.forEach((i, j) => (grid[i] = labels[j]))
  at.forEach((i, j) => {
    const x = i % cols
    const y = Math.floor(i / cols)
    const votes = new Map<number, number>()
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue
      const l = grid[ny * cols + nx]
      if (l >= 0) votes.set(l, (votes.get(l) ?? 0) + 1)
    }
    const [top, n] = [...votes.entries()].sort((a, b) => b[1] - a[1])[0] ?? [labels[j], 0]
    if (n >= 6 && top !== labels[j]) labels[j] = top
  })

  // Outfit colours: below the head (top fifth), not skin.
  const counts = centers.map(() => 0)
  labels.forEach((c, i) => {
    if (Math.floor(at[i] / cols) > rows * 0.2) counts[c]++
  })
  const outfit = centers.map((c, i) => ({ c, n: counts[i] })).filter((o) => o.n > 0 && !skinLike(o.c))
  const pool = outfit.length > 0 ? outfit : centers.map((c, i) => ({ c, n: counts[i] }))
  const total = pool.reduce((a, o) => a + o.n, 0)
  const main = [...pool].sort((a, b) => b.n - a.n)[0].c
  const vivid = pool.filter((o) => o.n > total * 0.03 && o.c !== main).sort((a, b) => hsv(b.c).s - hsv(a.c).s)[0]
  const accent = vivid && hsv(vivid.c).s > 0.25 ? vivid.c : mix(main, [255, 255, 255], 0.45)

  // Paint, with a 1 px ink outline around the figure.
  const image = document.createElement('canvas')
  image.width = cols + 2
  image.height = rows + 2
  const g = image.getContext('2d')!
  const out = g.createImageData(cols + 2, rows + 2)
  const put = (x: number, y: number, c: RGB) => {
    const o = ((y + 1) * (cols + 2) + (x + 1)) * 4
    out.data[o] = c[0]
    out.data[o + 1] = c[1]
    out.data[o + 2] = c[2]
    out.data[o + 3] = 255
  }
  at.forEach((i, j) => put(i % cols, Math.floor(i / cols), centers[labels[j]]))
  const isSolid = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows && solid[y * cols + x] === 1
  for (let y = -1; y <= rows; y++)
    for (let x = -1; x <= cols; x++)
      if (!isSolid(x, y) && (isSolid(x - 1, y) || isSolid(x + 1, y) || isSolid(x, y - 1) || isSolid(x, y + 1))) put(x, y, INK)
  g.putImageData(out, 0, 0)
  return { image, main: midTone(main), accent: midTone(accent) }
}

/** A creature's character map painted in the outfit's colours, 1 px per pixel. */
function paintCreature(c: Creature, main: RGB, accent: RGB, flip: boolean): HTMLCanvasElement {
  const w = Math.max(...c.rows.map((r) => r.length))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = c.rows.length
  const g = canvas.getContext('2d')!
  const pal: Record<string, RGB> = {
    o: INK,
    k: INK,
    m: main,
    d: mix(main, [0, 0, 0], 0.35),
    l: mix(main, [255, 255, 255], 0.35),
    a: accent,
    w: [244, 244, 244],
  }
  c.rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const col = pal[ch]
      if (!col) return
      g.fillStyle = toHex(col)
      g.fillRect(flip ? w - 1 - x : x, y, 1, 1)
    }),
  )
  return canvas
}

// A small, repeatable random sequence, so 換一組 shows a new set and redraws keep it.
function rng(seed: number) {
  let s = seed * 2654435761 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return ((s >>> 0) % 10000) / 10000
  }
}

/**
 * Draws the twin beside the subject (`body`, 0..1 coords) on a canvas holding
 * the photo, and, with `creatures`, two of them around the pair.
 */
export function drawPixelScene(ctx: CanvasRenderingContext2D, sprite: Sprite, body: FaceBox, creatures: boolean, seed: number) {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  const bx = body.x * W
  const by = body.y * H
  const bw = body.width * W
  const bh = body.height * H
  const feet = Math.min(H, by + bh)

  // The twin: about three quarters of the subject's height, on the roomier side,
  // a little in front of them.
  const scale = (bh * 0.75) / sprite.image.height
  const tw = sprite.image.width * scale
  const th = sprite.image.height * scale
  const left = bx > W - (bx + bw)
  let tx = left ? bx - tw + bw * 0.12 : bx + bw - bw * 0.12
  tx = Math.max(0, Math.min(W - tw, tx))
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(sprite.image, Math.round(tx), Math.round(feet - th), Math.round(tw), Math.round(th))

  if (creatures) {
    const rand = rng(seed + 1)
    const air = CREATURES.filter((c) => c.place === 'air')
    const ground = CREATURES.filter((c) => c.place === 'ground')
    const flyer = air[Math.floor(rand() * air.length)]
    const walker = ground[Math.floor(rand() * ground.length)]
    // Same pixel size as the twin, so they read as one scene.
    const unitFor = (c: Creature) => Math.max(scale * 0.8, (bh * c.size) / c.rows.length)
    // The flyer above the twin's shoulder, facing the subject.
    const fu = unitFor(flyer)
    const f = paintCreature(flyer, sprite.main, sprite.accent, !left)
    const fx = Math.max(0, Math.min(W - f.width * fu, left ? tx - f.width * fu * 0.2 : tx + tw - f.width * fu * 0.8))
    const fy = Math.max(0, feet - th - f.height * fu * (0.6 + rand() * 0.4))
    ctx.drawImage(f, Math.round(fx), Math.round(fy), Math.round(f.width * fu), Math.round(f.height * fu))
    // The walker on the other side, at the subject's feet, facing them.
    const wu = unitFor(walker)
    const w = paintCreature(walker, sprite.main, sprite.accent, left)
    const ww = w.width * wu
    const wx = Math.max(0, Math.min(W - ww, left ? bx + bw - bw * 0.15 : bx - ww + bw * 0.15))
    ctx.drawImage(w, Math.round(wx), Math.round(feet - w.height * wu), Math.round(ww), Math.round(w.height * wu))
  }
  ctx.imageSmoothingEnabled = true
}

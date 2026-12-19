import type { FaceBox } from '../engine/renderer'
import { CREATURES, type Creature } from './creatures'

/**
 * 像素分身 scene: the Q-style twin (chibi.ts) beside the main subject, with
 * optional pixel creatures coloured from the outfit. Drawn on the device.
 */

type RGB = [number, number, number]

export interface Sprite {
  /** The twin at 1 px per pixel, outlined, on a transparent ground. */
  image: HTMLCanvasElement
  /** Outfit colours for the creatures. */
  main: RGB
  accent: RGB
}

const INK: RGB = [27, 27, 31]

const toHex = ([r, g, b]: RGB) => `rgb(${r | 0}, ${g | 0}, ${b | 0})`
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

function value([r, g, b]: RGB) {
  return Math.max(r, g, b) / 255
}

// Creatures need a mid-tone body so their shading and eyes still show on a black or white outfit.
export function midTone(c: RGB): RGB {
  const v = value(c)
  if (v < 0.32) return mix(c, [255, 255, 255], (0.32 - v) / (1 - v) + 0.08)
  if (v > 0.85) return mix(c, [0, 0, 0], v - 0.8)
  return c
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
  const scale = (bh * 0.72) / sprite.image.height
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
    const f = paintCreature(flyer, midTone(sprite.main), midTone(sprite.accent), !left)
    const fx = Math.max(0, Math.min(W - f.width * fu, left ? tx - f.width * fu * 0.2 : tx + tw - f.width * fu * 0.8))
    const fy = Math.max(0, feet - th - f.height * fu * (0.6 + rand() * 0.4))
    ctx.drawImage(f, Math.round(fx), Math.round(fy), Math.round(f.width * fu), Math.round(f.height * fu))
    // The walker on the other side, at the subject's feet, facing them.
    const wu = unitFor(walker)
    const w = paintCreature(walker, midTone(sprite.main), midTone(sprite.accent), left)
    const ww = w.width * wu
    const wx = Math.max(0, Math.min(W - ww, left ? bx + bw - bw * 0.15 : bx - ww + bw * 0.15))
    ctx.drawImage(w, Math.round(wx), Math.round(feet - w.height * wu), Math.round(ww), Math.round(w.height * wu))
  }
  ctx.imageSmoothingEnabled = true
}

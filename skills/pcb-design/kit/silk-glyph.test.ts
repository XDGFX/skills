import { describe, expect, test } from "bun:test"
import { HATCH_W, silkTextSegments } from "./silk"
import { PLEX_MONO, PLEX_MONO_GLYPHS } from "./silk-font.generated"

// Rasterises the printed silk and holds it to JLC's 0.15 mm line: every inked point must lie in an
// inked disc 0.15 mm across. A 0.1 mm scanline on its own fails, as does any feature thinner.

const MIN_FEATURE = 0.15
const G = 0.005 // raster pitch, mm

type Pt = { x: number; y: number }
type Grid = { w: number; h: number; x0: number; y0: number; at: (i: number, j: number) => Pt }

function grid(pts: Pt[], margin: number): Grid {
  const [x0, y0] = [Math.min(...pts.map((p) => p.x)) - margin, Math.min(...pts.map((p) => p.y)) - margin]
  const w = Math.ceil((Math.max(...pts.map((p) => p.x)) + margin - x0) / G)
  const h = Math.ceil((Math.max(...pts.map((p) => p.y)) + margin - y0) / G)
  return { w, h, x0, y0, at: (i, j) => ({ x: x0 + (i + 0.5) * G, y: y0 + (j + 0.5) * G }) }
}

/** Ink: every pixel within half a stroke of a segment. */
function inkMask(g: Grid, segs: [Pt, Pt][], width: number): Uint8Array {
  const m = new Uint8Array(g.w * g.h)
  const r = width / 2
  for (const [a, b] of segs) {
    const [i0, i1] = [Math.floor((Math.min(a.x, b.x) - r - g.x0) / G), Math.ceil((Math.max(a.x, b.x) + r - g.x0) / G)]
    const [j0, j1] = [Math.floor((Math.min(a.y, b.y) - r - g.y0) / G), Math.ceil((Math.max(a.y, b.y) + r - g.y0) / G)]
    const [dx, dy] = [b.x - a.x, b.y - a.y]
    const l = dx * dx + dy * dy
    for (let j = Math.max(0, j0); j < Math.min(g.h, j1); j++)
      for (let i = Math.max(0, i0); i < Math.min(g.w, i1); i++) {
        const p = g.at(i, j)
        const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0
        if (Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy) <= r) m[j * g.w + i] = 1
      }
  }
  return m
}

/** The glyphs' own outlines, even-odd. */
function outlineMask(g: Grid, rings: Pt[][]): Uint8Array {
  const m = new Uint8Array(g.w * g.h)
  for (let j = 0; j < g.h; j++)
    for (let i = 0; i < g.w; i++) {
      const p = g.at(i, j)
      let c = false
      for (const ring of rings)
        for (let k = 0, l = ring.length - 1; k < ring.length; l = k++) {
          const [a, b] = [ring[k], ring[l]]
          if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c
        }
      if (c) m[j * g.w + i] = 1
    }
  return m
}

/** Felzenszwalb's exact distance transform, mm: each pixel's distance to the nearest set pixel. */
function distanceTo(g: Grid, set: Uint8Array): Float64Array {
  const INF = 1e20
  const f = new Float64Array(g.w * g.h).map((_, k) => (set[k] ? 0 : INF))
  const line = (get: (k: number) => number, put: (k: number, v: number) => void, n: number) => {
    const d = new Float64Array(n)
    const v = new Int32Array(n)
    const z = new Float64Array(n + 1)
    let k = 0
    v[0] = 0
    z[0] = -INF
    z[1] = INF
    for (let q = 1; q < n; q++) {
      let s = (get(q) + q * q - (get(v[k]) + v[k] * v[k])) / (2 * q - 2 * v[k])
      while (s <= z[k]) {
        k--
        s = (get(q) + q * q - (get(v[k]) + v[k] * v[k])) / (2 * q - 2 * v[k])
      }
      k++
      v[k] = q
      z[k] = s
      z[k + 1] = INF
    }
    k = 0
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++
      d[q] = (q - v[k]) ** 2 + get(v[k])
    }
    for (let q = 0; q < n; q++) put(q, d[q])
  }
  for (let i = 0; i < g.w; i++) line((j) => f[j * g.w + i], (j, x) => (f[j * g.w + i] = x), g.h)
  for (let j = 0; j < g.h; j++) line((i) => f[j * g.w + i], (i, x) => (f[j * g.w + i] = x), g.w)
  return f.map((s) => Math.sqrt(s) * G)
}

const not = (m: Uint8Array) => m.map((v) => 1 - v)

/** Ink pixels that no inked disc `MIN_FEATURE` across contains: a printed feature too thin. */
function thinInk(g: Grid, ink: Uint8Array): Pt[] {
  const rho = MIN_FEATURE / 2 - 2 * G // a pixel's slack each way
  const toBlank = distanceTo(g, not(ink))
  const centres = toBlank.map((d) => (d >= rho ? 1 : 0)) as unknown as Uint8Array
  const toCentre = distanceTo(g, Uint8Array.from(centres))
  const out: Pt[] = []
  for (let k = 0; k < ink.length; k++) if (ink[k] && toCentre[k] > rho + G) out.push(g.at(k % g.w, Math.floor(k / g.w)))
  return out
}

const CHARS = Object.keys(PLEX_MONO_GLYPHS).join("")

describe("SilkText", () => {
  for (const cap of [1.0, 1.2, 2.0])
    test(`prints no feature under ${MIN_FEATURE} mm, keeps each glyph whole and close to its outline at ${cap} mm caps`, () => {
      expect(HATCH_W).toBeGreaterThanOrEqual(MIN_FEATURE)
      const scale = cap / PLEX_MONO.capHeight
      const faults: string[] = []
      for (const ch of CHARS) {
        const segs = silkTextSegments({ text: ch, x: 0, y: 0, cap })
        const rings = PLEX_MONO_GLYPHS[ch].map((flat) =>
          Array.from({ length: flat.length / 2 }, (_, k) => ({ x: flat[2 * k] * scale, y: flat[2 * k + 1] * scale })),
        )
        const g = grid(rings.flat(), MIN_FEATURE)
        const ink = inkMask(g, segs, HATCH_W)
        const outline = outlineMask(g, rings)
        const at = (k: number) => g.at(k % g.w, Math.floor(k / g.w))
        const fmt = (p: Pt) => `(${p.x.toFixed(3)}, ${p.y.toFixed(3)})`

        const thin = thinInk(g, ink)
        if (thin.length) faults.push(`${ch}: ${thin.length} px of ink in no ${MIN_FEATURE} mm disc, first at ${fmt(thin[0])}`)

        // Whole: the glyph is inked everywhere but the rim of a corner or tip the stroke rounds off.
        const toBlank = distanceTo(g, not(outline))
        const bare = [...outline.keys()].filter((k) => outline[k] && toBlank[k] >= 0.04 && !ink[k])
        // An acute corner rounded off is a few pixels; a lost bar or stem is hundreds.
        if (bare.length > 20) faults.push(`${ch}: ${bare.length} px of glyph left bare, first at ${fmt(at(bare[0]))}`)

        // Close: ink strays past the outline only to grow a thin part to a full stroke.
        const toOutline = distanceTo(g, outline)
        const stray = [...ink.keys()].filter((k) => ink[k] && toOutline[k] > HATCH_W / 2 + G)
        if (stray.length) faults.push(`${ch}: ${stray.length} px of ink more than half a stroke outside, first at ${fmt(at(stray[0]))}`)
      }
      expect(faults).toEqual([])
    }, 60_000)
})

import { Fragment } from "react"
import { PLEX_MONO, PLEX_MONO_GLYPHS } from "./silk-font.generated"
import { glyphStrokes } from "./silk-glyph"

// House-style silkscreen: IBM Plex Mono 500, upper case, set lower-left, as on printed parts
// (docs/reference/part-design-language.md). tscircuit exports silkscreen as strokes only, so
// every filled shape is drawn as overlapping strokes, none narrower than JLC's 0.15 mm line.

export const RULE_W = 0.15 // furniture line width, mm: JLC's minimum silk line
export const HATCH_W = RULE_W // fill stroke width, mm: letters, dots and tabs
const HATCH_PITCH = 0.07 // scanline spacing, mm; under the stroke width so lines merge
const DASH = [0.6, 0.45] as const // a dashed line's mark and gap, mm: an alternative use or part

type Pt = { x: number; y: number }
type Layer = "top" | "bottom"

/** Even-odd scanline fill of a ring, as segments pulled in by half a stroke at each end. */
function hatch(ring: Pt[], w = HATCH_W, pitch = HATCH_PITCH): [Pt, Pt][] {
  const ys = ring.map((p) => p.y)
  const lo = Math.min(...ys) + w / 2
  const hi = Math.max(...ys) - w / 2
  const out: [Pt, Pt][] = []
  // Thinner than a stroke: one line through the middle.
  const rows = lo <= hi ? [] : [(lo + hi) / 2]
  for (let y = lo; y <= hi + 1e-9; y += pitch) rows.push(y)
  for (const y of rows) {
    const xs: number[] = []
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]
      const b = ring[(i + 1) % ring.length]
      if (a.y <= y !== b.y <= y) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x))
    }
    xs.sort((p, q) => p - q)
    // A keyhole's zero-width cut splits a span in two at the cut; join the halves again, or each
    // would be pulled in by half a stroke there and leave a notch along the cut.
    const spans: [number, number][] = []
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const last = spans[spans.length - 1]
      if (last && xs[i] - last[1] < 1e-6) last[1] = xs[i + 1]
      else spans.push([xs[i], xs[i + 1]])
    }
    for (const [l, r] of spans) {
      if (r - l < 1e-6) continue
      // Narrower than a stroke: one dot, centred, rather than spilling past the outline.
      if (r - l <= w) out.push([{ x: (l + r) / 2, y }, { x: (l + r) / 2, y }])
      else out.push([{ x: l + w / 2, y }, { x: r - w / 2, y }])
    }
  }
  return out
}

/** Where a horizontal line at `y` lies inside `ring`, even-odd, as [left, right] spans. */
function spans(ring: Pt[], y: number): [number, number][] {
  const xs: number[] = []
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    if (a.y <= y !== b.y <= y) xs.push(a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x))
  }
  xs.sort((p, q) => p - q)
  const out: [number, number][] = []
  for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]])
  return out
}

/**
 * A solid `outer` with `holes` knocked out of it, as scanlines. Each line is a stroke `w` wide, so
 * a hole is cut from it wherever the hole comes within the stroke's half-width above or below, and
 * every hole is grown by `grow` all round: the knocked-out strokes then print at least their own
 * width plus 2 × `grow`, which ink spread at the fab would otherwise close up.
 */
function knockout(outer: Pt[], holes: Pt[][], grow: number, w = HATCH_W, pitch = HATCH_PITCH): [Pt, Pt][] {
  const ys = outer.map((p) => p.y)
  const lo = Math.min(...ys) + w / 2
  const hi = Math.max(...ys) - w / 2
  const out: [Pt, Pt][] = []
  for (let y = lo; y <= hi + 1e-9; y += pitch) {
    // The holes across the stroke's band: sampled at the band's edges, at every corner inside it,
    // where a slanted edge reaches furthest, and finely between, so no slanted stroke slips
    // between two samples. Each a hair off the corner, so no sample runs along a glyph's edge.
    const cut: [number, number][] = []
    const band = w / 2 + grow
    const at = new Set<number>()
    for (let s = y - band; s <= y + band + 1e-9; s += band / 12) at.add(s)
    for (const ring of holes) for (const p of ring) if (Math.abs(p.y - y) <= band) at.add(p.y)
    for (const s0 of at)
      for (const s of [s0 - 1e-6, s0 + 1e-6])
        for (const ring of holes) cut.push(...spans(ring, s).map(([l, r]): [number, number] => [l - grow, r + grow]))
    cut.sort((a, b) => a[0] - b[0])
    for (let [l, r] of spans(outer, y)) {
      for (const [cl, cr] of cut) {
        if (cr <= l || cl >= r) continue
        if (cl - l >= w) out.push([{ x: l + w / 2, y }, { x: cl - w / 2, y }])
        l = Math.max(l, cr)
      }
      if (r - l >= w) out.push([{ x: l + w / 2, y }, { x: r - w / 2, y }])
    }
  }
  return out
}

const Lines = ({ segments, layer, width }: { segments: [Pt, Pt][]; layer: Layer; width: number }) => (
  <>
    {segments.map(([p, q], i) => (
      <Fragment key={i}>
        <silkscreenline x1={p.x} y1={p.y} x2={q.x} y2={q.y} strokeWidth={width} layer={layer} />
      </Fragment>
    ))}
  </>
)

export const silkTextWidth = (text: string, cap: number) =>
  (text.length * PLEX_MONO.advance * cap) / PLEX_MONO.capHeight

type SilkTextProps = {
  /** Set as given: upper case, except the `r` of a part ID. */
  text: string
  /** Lower-left of the first capital as read, or its baseline centre with `align="centre"`. */
  x: number
  y: number
  /** Cap height in mm. 1.2 mm is the smallest that prints cleanly at JLC. */
  cap: number
  align?: "left" | "centre"
  layer?: Layer
  /** 90 runs the line up the board from (x, y). */
  rotation?: 0 | 90
  /** Space added between letters, in mm, to justify a line to a set width. */
  tracking?: number
  /**
   * "pole": a pin's or pole's name, or a polarity mark, which may repeat from one connector to the
   * next; no other text may. "caption": what a part is, which starts with no designator.
   */
  role?: "pole" | "caption"
}

/**
 * What silk-layout.ts reads back from circuit.json: a text's string and its ink's box, as a note,
 * which no Gerber carries. tscircuit drops a note rect's text, so the box and its text are a pair
 * of notes on one centre.
 */
const SilkTag = ({ text, role, layer, pts }: { text: string; role?: string; layer: Layer; pts: Pt[] }) => {
  if (!pts.length) return null
  // The hatch's lines are centres: the ink reaches half a stroke past them.
  const h = HATCH_W / 2
  const [l, r] = [Math.min(...pts.map((p) => p.x)) - h, Math.max(...pts.map((p) => p.x)) + h]
  const [b, t] = [Math.min(...pts.map((p) => p.y)) - h, Math.max(...pts.map((p) => p.y)) + h]
  const [x, y] = [(l + r) / 2, (b + t) / 2]
  return (
    <>
      <pcbnoterect pcbX={x} pcbY={y} width={r - l} height={t - b} layer={layer} strokeWidth={0} hasStroke={false} />
      <pcbnotetext pcbX={x} pcbY={y} text={`${SILK_TAG}${role ?? "text"}:${text}`} fontSize={0.2}
        anchorAlignment="center" layer={layer} />
    </>
  )
}
export const SILK_TAG = "silk:"

/**
 * The box a part's outline takes when the board draws it rather than its footprint (a can, a
 * regulator's case), so silk-layout.ts measures the part's designator from it and not from its
 * pads alone. Draws nothing.
 */
export const PartRegion = ({ part, x0, y0, x1, y1 }: { part: string; x0: number; y0: number; x1: number; y1: number }) => (
  <SilkTag text={part} role="region" layer="top" pts={[{ x: x0, y: y0 }, { x: x1, y: y1 }]} />
)

/** One glyph's strokes at a cap height, set at the origin, cached: a board sets the same few. */
const glyphCache = new Map<string, [Pt, Pt][]>()
function glyph(ch: string, cap: number): [Pt, Pt][] {
  const key = `${ch}@${cap}`
  let segs = glyphCache.get(key)
  if (!segs) {
    const scale = cap / PLEX_MONO.capHeight
    const rings = (PLEX_MONO_GLYPHS[ch] ?? []).map((flat) => {
      const ring: Pt[] = []
      for (let k = 0; k < flat.length; k += 2) ring.push({ x: flat[k] * scale, y: flat[k + 1] * scale })
      return ring
    })
    segs = glyphStrokes(rings, HATCH_W)
    glyphCache.set(key, segs)
  }
  return segs
}

/** A line of house-font text as strokes HATCH_W wide, board mm. */
export function silkTextSegments({ text, x, y, cap, align = "left", layer = "top", rotation = 0, tracking = 0 }: SilkTextProps): [Pt, Pt][] {
  const scale = cap / PLEX_MONO.capHeight
  const startX = align === "centre" ? -silkTextWidth(text, cap) / 2 : 0
  // Read from the bottom, text runs towards -x on the board.
  const mirror = layer === "bottom" ? -1 : 1
  const place = (p: Pt): Pt => {
    const lx = mirror * p.x
    return rotation === 90 ? { x: x - p.y, y: y + lx } : { x: x + lx, y: y + p.y }
  }
  const segments: [Pt, Pt][] = []
  ;[...text].forEach((ch, i) => {
    if (ch !== " " && !PLEX_MONO_GLYPHS[ch]) {
      throw new Error(`SilkText: no glyph for "${ch}" in "${text}". Add it to CHARSET in scripts/silk_font.py.`)
    }
    const dx = startX + i * (PLEX_MONO.advance * scale + tracking)
    for (const [a, b] of glyph(ch, cap)) segments.push([place({ x: a.x + dx, y: a.y }), place({ x: b.x + dx, y: b.y })])
  })
  return segments
}

export const SilkText = (props: SilkTextProps) => {
  const { text, layer = "top", role } = props
  const segments = silkTextSegments(props)
  return (
    <>
      <Lines segments={segments} layer={layer} width={HATCH_W} />
      <SilkTag text={text} role={role} layer={layer} pts={segments.flat()} />
    </>
  )
}

/**
 * Lettering a generator has drawn as pen strokes, each [x1, y1, x2, y2, width] in board mm, tagged
 * with its text so silk-layout.ts holds it to the same air as the rest.
 */
export const SilkStrokes = ({ text, lines, layer = "top" }: { text: string; lines: number[][]; layer?: Layer }) => {
  const segments = lines.map(([x1, y1, x2, y2]): [Pt, Pt] => [{ x: x1, y: y1 }, { x: x2, y: y2 }])
  return (
    <>
      {lines.map(([x1, y1, x2, y2, w], i) => (
        <Fragment key={i}>
          <silkscreenline x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={w} layer={layer} />
        </Fragment>
      ))}
      <SilkTag text={text} layer={layer} pts={segments.flat()} />
    </>
  )
}

/** Where a line of text's ink starts, past its first glyph's side bearing, mm: the hatch's ink
 * lands on the glyph's outline. */
export const silkTextInset = (text: string, cap: number) => {
  const xs = (PLEX_MONO_GLYPHS[text[0]] ?? []).flatMap((r) => r.filter((_, i) => i % 2 === 0))
  return xs.length ? (Math.min(...xs) * cap) / PLEX_MONO.capHeight : 0
}

/** How far a tab's knocked-out letters are grown all round, so their thinnest stroke prints. */
export const KNOCK_GROW = 0.025

/** Glyphs a tab may use beyond the font's: the minus, as wide and as heavy as the plus's bar. */
const TAB_GLYPHS: Record<string, number[][]> = { "−": [[62, 261, 538, 261, 538, 350, 62, 350]] }

/**
 * A solid tab with its text knocked out, centred on (x, y), `w` × `h` with corners rounded `r`:
 * the supply's polarity, which must read at a glance. Letters are spaced `tracking` further apart
 * than the font sets them, so the ink between them stays wide enough to print. On the back, the
 * text reads from the back. Turned 90, the tab runs up the board from its foot, `w` along it, and
 * is otherwise the same tab turned whole.
 */
export type TabProps = {
  text: string; x: number; y: number; w: number; h: number; cap: number; r?: number; tracking?: number; layer?: Layer
  rotation?: 0 | 90
}

/** A knockout tab's scanlines and its letters' outlines, board mm. */
export function knockoutTab(props: TabProps) {
  const { x, y, rotation = 0 } = props
  const flat = flatTab(props)
  if (rotation === 0) return flat
  const turn = (p: Pt): Pt => ({ x: x - (p.y - y), y: y + (p.x - x) })
  return {
    segments: flat.segments.map(([a, b]): [Pt, Pt] => [turn(a), turn(b)]),
    letters: flat.letters.map((ring) => ring.map(turn)),
  }
}

function flatTab({ text, x, y, w, h, cap, r = 0.35, tracking = 0, layer = "top" }: TabProps) {
  const scale = cap / PLEX_MONO.capHeight
  const step = PLEX_MONO.advance * scale + tracking
  const glyphs = [...text].flatMap((ch, i) => {
    const rings = TAB_GLYPHS[ch] ?? PLEX_MONO_GLYPHS[ch]
    if (ch !== " " && !rings) throw new Error(`KnockoutTab: no glyph for "${ch}" in "${text}"`)
    return (rings ?? []).map((flat) => {
      const ring: Pt[] = []
      for (let k = 0; k < flat.length; k += 2) ring.push({ x: i * step + flat[k] * scale, y: flat[k + 1] * scale })
      return ring
    })
  })
  // Centre the ink, not the advance cells, in the tab; read from the back, x runs the other way.
  const xs = glyphs.flat().map((p) => p.x)
  const ys = glyphs.flat().map((p) => p.y)
  const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
  const mirror = layer === "bottom" ? -1 : 1
  const letters = glyphs.map((ring) => ring.map((p) => ({ x: x + mirror * (p.x - cx), y: y + p.y - cy })))
  const n = 6
  const corner = (qx: number, qy: number, a0: number) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = ((a0 + (90 * i) / n) * Math.PI) / 180
      return { x: qx + r * Math.cos(a), y: qy + r * Math.sin(a) }
    })
  const [hw, hh] = [w / 2 - r, h / 2 - r]
  const tab = [...corner(x + hw, y - hh, 270), ...corner(x + hw, y + hh, 0), ...corner(x - hw, y + hh, 90), ...corner(x - hw, y - hh, 180)]
  // The letters sit inside the tab with a rim of ink between them and its edge at least JLC's
  // 0.15 mm line; a letter past the edge would turn to ink, as the knockout is even-odd.
  const m = KNOCK_GROW + 0.2 // 0.15 mm of ink, and 0.05 to spare
  const inner = [x - w / 2 + m, x + w / 2 - m, y - h / 2 + m, y + h / 2 - m]
  const [lx, ly] = [letters.flat().map((p) => p.x), letters.flat().map((p) => p.y)]
  if (Math.min(...lx) < inner[0] || Math.max(...lx) > inner[1] || Math.min(...ly) < inner[2] || Math.max(...ly) > inner[3])
    throw new Error(`KnockoutTab: "${text}" at ${cap} mm caps doesn't fit a ${w} × ${h} mm tab`)
  return { segments: knockout(tab, letters, KNOCK_GROW), letters }
}

export const KnockoutTab = (props: TabProps) => {
  const { segments } = knockoutTab(props)
  const layer = props.layer ?? "top"
  return (
    <>
      <Lines segments={segments} layer={layer} width={HATCH_W} />
      <SilkTag text={props.text} layer={layer} pts={segments.flat()} />
    </>
  )
}

/**
 * A horizontal bracket from x1 to x2 with end ticks `tick` long (signed: up is positive), solid,
 * or dashed for an alternative use.
 */
export const SilkBracket = ({
  x1,
  x2,
  y,
  tick,
  dashed = false,
  vertical = false,
}: { x1: number; x2: number; y: number; tick: number; dashed?: boolean; vertical?: boolean }) => {
  // Drawn horizontally; a vertical bracket swaps the axes, so x1..x2 run up the board at x = y.
  const segments: [Pt, Pt][] = [
    [{ x: x1, y }, { x: x1, y: y + tick }],
    [{ x: x2, y }, { x: x2, y: y + tick }],
  ]
  if (dashed) {
    const [on, off] = DASH
    for (let x = x1; x < x2; x += on + off) segments.push([{ x, y }, { x: Math.min(x + on, x2), y }])
  } else {
    segments.push([{ x: x1, y }, { x: x2, y }])
  }
  const placed = vertical
    ? segments.map(([p, q]) => [{ x: p.y, y: p.x }, { x: q.y, y: q.x }] as [Pt, Pt])
    : segments
  return <Lines segments={placed} layer="top" width={RULE_W} />
}

/** A round pad an outline must break round: centre and radius, mm. */
export type Keep = { x: number; y: number; r: number }
/** Air between an outline's ink and a pad it breaks round: JLC's 0.15 mm and half the rule. */
export const PAD_AIR = 0.15 + RULE_W / 2

/**
 * A polyline with every stretch that comes within a pad's radius plus PAD_AIR taken out, as the
 * runs left. An outline that has to pass over another part's pad breaks round it.
 */
export function clipAround(path: Pt[], keep: Keep[]): Pt[][] {
  const runs: Pt[][] = []
  let run: Pt[] = []
  const end = () => {
    if (run.length > 1) runs.push(run)
    run = []
  }
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b] = [path[i], path[i + 1]]
    const [dx, dy] = [b.x - a.x, b.y - a.y]
    const len2 = dx * dx + dy * dy
    // The stretches of t in [0, 1] inside each pad's circle, merged.
    const cuts: [number, number][] = []
    for (const k of keep) {
      const r = k.r + PAD_AIR
      const [fx, fy] = [a.x - k.x, a.y - k.y]
      const B = 2 * (fx * dx + fy * dy)
      const C = fx * fx + fy * fy - r * r
      const disc = B * B - 4 * len2 * C
      if (!len2 || disc <= 0) continue
      const s = Math.sqrt(disc)
      const [t0, t1] = [(-B - s) / (2 * len2), (-B + s) / (2 * len2)]
      if (t1 > 0 && t0 < 1) cuts.push([Math.max(0, t0), Math.min(1, t1)])
    }
    cuts.sort((p, q) => p[0] - q[0])
    const at = (t: number): Pt => ({ x: a.x + dx * t, y: a.y + dy * t })
    let t = 0
    if (!run.length) run.push(a)
    for (const [t0, t1] of cuts) {
      if (t1 <= t) continue
      if (t0 > t) run.push(at(t0))
      end()
      t = Math.max(t, t1)
      if (t < 1) run.push(at(t))
    }
    if (t < 1) run.push(b)
  }
  end()
  return runs
}

const runLength = (run: Pt[]) => run.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - run[i].x, p.y - run[i].y), 0)

/** A polyline, broken round `keep`, as silkscreen paths; a run left shorter than `minRun` is dropped. */
export const SilkPath = ({ path, keep = [], width = RULE_W, layer = "top", minRun = 0 }: { path: Pt[]; keep?: Keep[]; width?: number; layer?: Layer; minRun?: number }) => (
  <>
    {clipAround(path, keep).filter((run) => runLength(run) >= minRun).map((route, i) => (
      <Fragment key={i}>
        <silkscreenpath route={route} strokeWidth={width} layer={layer} />
      </Fragment>
    ))}
  </>
)

/** A closed polygon's points, back to the first. */
export const closed = (pts: Pt[]) => [...pts, pts[0]]
export const circlePts = (x: number, y: number, r: number, n = 64): Pt[] =>
  closed(Array.from({ length: n }, (_, i) => ({ x: x + r * Math.cos((2 * Math.PI * i) / n), y: y + r * Math.sin((2 * Math.PI * i) / n) })))
export const rectPts = (x: number, y: number, w: number, h: number): Pt[] =>
  closed([{ x: x - w / 2, y: y - h / 2 }, { x: x + w / 2, y: y - h / 2 }, { x: x + w / 2, y: y + h / 2 }, { x: x - w / 2, y: y + h / 2 }])
/** A stadium: a rectangle w long with fully rounded ends, along x. */
export const pillPts = (x: number, y: number, w: number, h: number, n = 16): Pt[] => {
  const r = h / 2
  const arc = (cx: number, a0: number) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + (Math.PI * i) / n
      return { x: cx + r * Math.cos(a), y: y + r * Math.sin(a) }
    })
  return closed([...arc(x + w / 2 - r, -Math.PI / 2), ...arc(x - w / 2 + r, Math.PI / 2)])
}

/** A part's outline centred on (x, y): solid for the part fitted, dashed for an alternative. */
export const SilkRect = ({ x, y, w, h, dashed = false }: { x: number; y: number; w: number; h: number; dashed?: boolean }) => {
  const [l, r, b, t] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2]
  const sides: [Pt, Pt][] = [
    [{ x: l, y: b }, { x: r, y: b }],
    [{ x: r, y: b }, { x: r, y: t }],
    [{ x: r, y: t }, { x: l, y: t }],
    [{ x: l, y: t }, { x: l, y: b }],
  ]
  const [on, off] = DASH
  const segments = !dashed
    ? sides
    : sides.flatMap(([p, q]) => {
        const len = Math.hypot(q.x - p.x, q.y - p.y)
        const at = (d: number): Pt => ({ x: p.x + ((q.x - p.x) * d) / len, y: p.y + ((q.y - p.y) * d) / len })
        const out: [Pt, Pt][] = []
        for (let d = 0; d < len; d += on + off) out.push([at(d), at(Math.min(d + on, len))])
        return out
      })
  return <Lines segments={segments} layer="top" width={RULE_W} />
}

/**
 * Filled artwork from flat [x0, y0, x1, y1, …] rings in board coordinates, as generated by
 * tools/silk_art.py. Its stroke is a hair wider than the lettering's, which is how the generator
 * tells its own lines from the text it must keep clear of.
 */
export const SilkFill = ({ rings, stroke, layer }: { rings: number[][]; stroke: number; layer: Layer }) => {
  const segments: [Pt, Pt][] = []
  for (const flat of rings) {
    const ring: Pt[] = []
    for (let k = 0; k < flat.length; k += 2) ring.push({ x: flat[k], y: flat[k + 1] })
    segments.push(...hatch(ring, stroke, stroke * 0.75))
  }
  return <Lines segments={segments} layer={layer} width={stroke} />
}

/** A filled dot: the brand's two-dot mark is two of these. */
export const SilkDot = ({ x, y, d, layer = "top" }: { x: number; y: number; d: number; layer?: Layer }) => {
  const ring = Array.from({ length: 48 }, (_, i) => ({
    x: x + (d / 2) * Math.cos((i / 48) * 2 * Math.PI),
    y: y + (d / 2) * Math.sin((i / 48) * 2 * Math.PI),
  }))
  return <Lines segments={hatch(ring)} layer={layer} width={HATCH_W} />
}

/** Datum ring around a mounting hole: a circle with four inward ticks, as on the brand's crosshairs. */
export const DatumRing = ({ x, y, r, tick = 0.7, layer = "top" }: { x: number; y: number; r: number; tick?: number; layer?: Layer }) => {
  const segments: [Pt, Pt][] = [0, 90, 180, 270].map((deg) => {
    const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]
    return [
      { x: x + c * r, y: y + s * r },
      { x: x + c * (r - tick), y: y + s * (r - tick) },
    ]
  })
  return (
    <>
      <silkscreencircle pcbX={x} pcbY={y} radius={r} strokeWidth={RULE_W} layer={layer} />
      <Lines segments={segments} layer={layer} width={RULE_W} />
    </>
  )
}

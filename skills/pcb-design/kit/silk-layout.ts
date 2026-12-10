// Checks a built circuit.json's silk as a layout, where silk-check.ts checks it against copper:
// every through-hole part named once, beside itself; no two texts alike; and no text or part
// outline over another's. SilkText leaves each text's string and ink box behind as a pair of
// notes, which is how this reads text back from what is otherwise thousands of hatch lines.

export type Pt = { x: number; y: number }
type Box = [number, number, number, number]
type Seg = { a: Pt; b: Pt; half: number }

/** Air between a text's ink and anything else drawn, mm. */
export const TEXT_GAP = 0.15
/** Air between two parts' outlines, mm, so they read as two. */
export const OUTLINE_GAP = 0.1
/** How far a designator may stand from its part's pads and outline, mm. */
export const NEAR = 2.5
const TAG = "silk:"
const HATCH_W = 0.15 // silk.tsx's letter stroke; kept here so the CLI loads no React

export type SilkTextTag = { text: string; role: string; layer: string; box: Box }
type Owner = { name: string; layer: string; segs: Seg[]; box: Box }

export type LayoutOptions = {
  /**
   * A module or socket standing over flat parts: its outline may span theirs. Each entry names the
   * module and the parts under it; nothing else is let off.
   */
  spans?: Record<string, string[]>
  /** Parts fitted by hand with no plated hole, which need a designator all the same. */
  handFitted?: string[]
  /** Parts that need no designator, each with why. */
  unnamed?: Record<string, string>
  /** Parts the silk names by what they carry rather than their designator: a test point by its net. */
  aliases?: Record<string, string>
}

const segDist = (p: Pt, a: Pt, b: Pt) => {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l = dx * dx + dy * dy
  const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy)
}
const crosses = (a: Pt, b: Pt, c: Pt, d: Pt) => {
  const o = (p: Pt, q: Pt, r: Pt) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x))
  return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b)
}
const segSeg = (a: Pt, b: Pt, c: Pt, d: Pt) =>
  crosses(a, b, c, d) ? 0 : Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b))
const boxPoly = ([l, b, r, t]: Box): Pt[] => [{ x: l, y: b }, { x: r, y: b }, { x: r, y: t }, { x: l, y: t }]
const inBox = (p: Pt, [l, b, r, t]: Box, g = 0) => p.x > l - g && p.x < r + g && p.y > b - g && p.y < t + g
const grow = ([l, b, r, t]: Box, g: number): Box => [l - g, b - g, r + g, t + g]
const overlap = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]
const boxOf = (pts: Pt[]): Box => [
  Math.min(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y)),
  Math.max(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.y)),
]
const join = (a: Box, b: Box): Box => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]
/** Distance from a segment to a box, 0 if it enters it. */
const segBox = (s: Seg, box: Box) => {
  if (inBox(s.a, box) || inBox(s.b, box)) return 0
  const poly = boxPoly(box)
  let d = Infinity
  for (let i = 0; i < 4; i++) d = Math.min(d, segSeg(s.a, s.b, poly[i], poly[(i + 1) % 4]))
  return d
}
const boxGap = (a: Box, b: Box) =>
  Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3]))
const segsBox = (segs: Seg[]) => boxOf(segs.flatMap((s) => [s.a, s.b]))
const fmt = ([l, b, r, t]: Box) => `(${((l + r) / 2).toFixed(1)}, ${((b + t) / 2).toFixed(1)})`

/** Every SilkText on the board, read back from the notes it leaves. */
export function silkTexts(circuit: any[]): SilkTextTag[] {
  const rects = circuit.filter((e) => e.type === "pcb_note_rect")
  const out: SilkTextTag[] = []
  for (const n of circuit) {
    if (n.type !== "pcb_note_text" || !n.text?.startsWith(TAG)) continue
    const [role, ...rest] = n.text.slice(TAG.length).split(":")
    const r = rects.find((q) =>
      q.layer === n.layer && Math.abs(q.center.x - n.anchor_position.x) < 1e-6 && Math.abs(q.center.y - n.anchor_position.y) < 1e-6)
    if (!r) throw new Error(`silk text "${n.text}" has no box`)
    const box: Box = [r.center.x - r.width / 2, r.center.y - r.height / 2, r.center.x + r.width / 2, r.center.y + r.height / 2]
    out.push({ text: rest.join(":"), role, layer: n.layer, box })
  }
  return out
}

/** Each silk element's strokes as segments, with what drew it: a part's name, or `null`. */
function silkElements(circuit: any[]) {
  const names = new Map(circuit.filter((e) => e.type === "source_component").map((s) => [s.source_component_id, s.name]))
  const owner = new Map(circuit.filter((e) => e.type === "pcb_component").map((c) => [c.pcb_component_id, names.get(c.source_component_id)]))
  const out: { owner: string | null; layer: string; segs: Seg[] }[] = []
  for (const e of circuit) {
    let pts: Pt[] | null = null
    if (e.type === "pcb_silkscreen_line") pts = [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }]
    else if (e.type === "pcb_silkscreen_path") pts = e.route
    else if (e.type === "pcb_silkscreen_rect") {
      const box: Box = [e.center.x - e.width / 2, e.center.y - e.height / 2, e.center.x + e.width / 2, e.center.y + e.height / 2]
      const p = boxPoly(box)
      pts = [...p, p[0]]
    } else if (e.type === "pcb_silkscreen_circle") {
      pts = Array.from({ length: 49 }, (_, i) => ({
        x: e.center.x + e.radius * Math.cos((2 * Math.PI * i) / 48),
        y: e.center.y + e.radius * Math.sin((2 * Math.PI * i) / 48),
      }))
    }
    if (!pts) continue
    const half = e.stroke_width / 2
    const segs = pts.length === 1 ? [{ a: pts[0], b: pts[0], half }] : pts.slice(1).map((b, i) => ({ a: pts![i], b, half }))
    out.push({ owner: e.pcb_component_id ? (owner.get(e.pcb_component_id) ?? null) : null, layer: e.layer, segs })
  }
  return out
}

/** Every part's pads, as boxes, by name. */
function padBoxes(circuit: any[]) {
  const names = new Map(circuit.filter((e) => e.type === "source_component").map((s) => [s.source_component_id, s.name]))
  const owner = new Map(circuit.filter((e) => e.type === "pcb_component").map((c) => [c.pcb_component_id, names.get(c.source_component_id)]))
  const out: { owner: string; layers: string[]; box: Box; plated: boolean; round?: Pt & { r: number } }[] = []
  for (const e of circuit) {
    const who = owner.get(e.pcb_component_id)
    if (!who) continue
    if (e.type === "pcb_plated_hole") {
      const [w, h] = e.outer_diameter ? [e.outer_diameter, e.outer_diameter]
        : e.rect_pad_width ? [e.rect_pad_width, e.rect_pad_height] : [e.outer_width, e.outer_height]
      const turned = Math.abs(((e.rect_ccw_rotation ?? e.ccw_rotation ?? 0) % 180)) === 90
      const [bw, bh] = turned ? [h, w] : [w, h]
      const round = e.outer_diameter ? { x: e.x, y: e.y, r: e.outer_diameter / 2 } : undefined
      out.push({ owner: who, layers: ["top", "bottom"], box: [e.x - bw / 2, e.y - bh / 2, e.x + bw / 2, e.y + bh / 2], plated: true, round })
    } else if (e.type === "pcb_smtpad") {
      const pts: Pt[] = e.shape === "polygon" ? e.points
        : e.shape === "circle" ? [{ x: e.x - e.radius, y: e.y - e.radius }, { x: e.x + e.radius, y: e.y + e.radius }]
        : [{ x: e.x - e.width / 2, y: e.y - e.height / 2 }, { x: e.x + e.width / 2, y: e.y + e.height / 2 }]
      out.push({ owner: who, layers: [e.layer], box: boxOf(pts), plated: false })
    }
  }
  return out
}

/**
 * Every fault in the silk's layout on `layer`, each led by its kind: `designator:` (a part named
 * other than once, or far from itself), `repeat:` (two texts alike) or `overlap:` (silk over silk).
 */
export function checkLayout(
  circuit: any[],
  { spans = {}, handFitted = [], unnamed = {}, aliases = {} }: LayoutOptions = {},
  layer = "top",
) {
  const faults: string[] = []
  const tags = silkTexts(circuit).filter((t) => t.layer === layer)
  const texts = tags.filter((t) => t.role !== "region")
  // Outlines the board draws for a part, by part: see silk.tsx's PartRegion.
  const drawn = new Map(tags.filter((t) => t.role === "region").map((t) => [t.text, t.box]))
  const pads = padBoxes(circuit)
  // A text's own hatch: its lettering width, inside its box.
  const isInk = (s: Seg[]) => s.every((q) => Math.abs(q.half * 2 - HATCH_W) < 1e-6) &&
    texts.some((t) => s.every((q) => inBox(q.a, t.box, 1e-3) && inBox(q.b, t.box, 1e-3)))
  const elements = silkElements(circuit).filter((e) => e.layer === layer && !isInk(e.segs))
  const exempt = (a: string, b: string) => spans[a]?.includes(b) || spans[b]?.includes(a)

  // Repeats: a pole's name may recur from connector to connector, and a caption's line may share a
  // word with another's ("BRAKE", "BYPASS"); a designator or any other text may not.
  const seen = new Map<string, SilkTextTag>()
  for (const t of texts) {
    if (t.role === "pole" || t.role === "caption") continue
    if (seen.has(t.text)) faults.push(`repeat: "${t.text}" appears twice, at ${fmt(seen.get(t.text)!.box)} and ${fmt(t.box)}`)
    else seen.set(t.text, t)
  }

  // Text over text.
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++)
      if (boxGap(texts[i].box, texts[j].box) < TEXT_GAP - 1e-6)
        faults.push(`overlap: "${texts[i].text}" and "${texts[j].text}" touch, at ${fmt(texts[i].box)}`)

  // Text over any other silk: outlines, brackets, rings, dots.
  for (const t of texts) {
    for (const e of elements) {
      if (!overlap(grow(t.box, TEXT_GAP + 0.2), segsBox(e.segs))) continue
      const d = Math.min(...e.segs.map((s) => segBox(s, t.box) - s.half))
      if (d < TEXT_GAP - 1e-6) faults.push(`overlap: "${t.text}" at ${fmt(t.box)} is ${Math.max(0, d).toFixed(2)} mm from ${e.owner ?? "board"} silk`)
    }
  }

  // Part outlines: one part's never crosses or overlaps another's, nor lies over another's pads.
  const owners = new Map<string, Owner>()
  for (const e of elements) {
    if (!e.owner) continue
    const o = owners.get(e.owner)
    if (o) o.segs.push(...e.segs)
    else owners.set(e.owner, { name: e.owner, layer, segs: [...e.segs], box: segsBox(e.segs) })
  }
  for (const o of owners.values()) o.box = segsBox(o.segs)
  const list = [...owners.values()]
  // A closed outline is a region: another part's silk inside it overlaps it as surely as crossing.
  const regions = new Map<string, Pt[][]>()
  for (const e of elements) {
    if (!e.owner) continue
    const pts = [e.segs[0].a, ...e.segs.map((s) => s.b)]
    const closed = pts.length > 3 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 1e-6
    if (closed) regions.set(e.owner, [...(regions.get(e.owner) ?? []), pts])
  }
  const within = (p: Pt, poly: Pt[]) => {
    let c = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [a, b] = [poly[i], poly[j]]
      if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c
    }
    return c
  }
  const inside = (a: Owner, b: Owner) =>
    (regions.get(a.name) ?? []).some((poly) => b.segs.some((s) => within(s.a, poly) || within(s.b, poly)))
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const [a, b] = [list[i], list[j]]
      if (exempt(a.name, b.name) || !overlap(grow(a.box, OUTLINE_GAP + 0.2), b.box)) continue
      let touch = inside(a, b) || inside(b, a)
      for (let p = 0; !touch && p < a.segs.length; p++)
        for (const q of b.segs)
          if (segSeg(a.segs[p].a, a.segs[p].b, q.a, q.b) < a.segs[p].half + q.half + OUTLINE_GAP) { touch = true; break }
      if (touch) faults.push(`overlap: ${a.name}'s outline meets ${b.name}'s, at ${fmt(a.box)} and ${fmt(b.box)}`)
    }
  for (const o of list)
    for (const p of pads) {
      if (p.owner === o.name || !p.layers.includes(layer) || exempt(o.name, p.owner) || !overlap(grow(o.box, 0.3), p.box)) continue
      const gap = (s: Seg) => p.round ? segDist(p.round, s.a, s.b) - p.round.r : segBox(s, p.box)
      if (o.segs.some((s) => gap(s) < s.half))
        faults.push(`overlap: ${o.name}'s outline crosses a pad of ${p.owner}, at ${fmt(p.box)}`)
    }
  // Board silk (brackets, rings, rules) over a part's outline.
  for (const e of elements) {
    if (e.owner) continue
    const b = segsBox(e.segs)
    for (const o of list) {
      if (!overlap(grow(b, 0.3), o.box)) continue
      if (e.segs.some((s) => o.segs.some((q) => segSeg(s.a, s.b, q.a, q.b) < s.half + q.half)))
        faults.push(`overlap: board silk at ${fmt(b)} meets ${o.name}'s outline`)
    }
  }

  // Designators: each through-hole or hand-fitted part named once, as a text's first word, beside it.
  if (layer === "top") {
    const parts = new Set([...pads.filter((p) => p.plated).map((p) => p.owner), ...handFitted])
    for (const name of [...parts].sort()) {
      if (unnamed[name]) continue
      let region = owners.get(name)?.box ?? drawn.get(name)
      const extra = drawn.get(name)
      if (region && extra) region = join(region, extra)
      for (const p of pads) if (p.owner === name) region = region ? join(region, p.box) : p.box
      // A part named by its net is named by the one text of that net beside it: two pads on one
      // net share their name.
      const own = aliases[name]
        ? texts.filter((t) => t.text === aliases[name] && region && boxGap(t.box, region) <= NEAR)
        : texts.filter((t) => t.role === "text" && t.text.split(" ")[0] === name)
      if (own.length !== 1) {
        faults.push(`designator: ${name} has ${own.length} designators`)
        continue
      }
      const gap = region ? boxGap(own[0].box, region) : Infinity
      if (gap > NEAR) faults.push(`designator: ${name}'s designator is ${gap.toFixed(1)} mm from it`)
    }
  }
  return { faults: [...new Set(faults)], texts: texts.length }
}

// Usage, from a board's directory: bun <kit>/silk-layout.ts [circuit.json] [board.tsx]. The board
// module exports SILK_LAYOUT, its LayoutOptions; the board's tests run this too, with the same.
if (import.meta.main) {
  const board = await import(Bun.pathToFileURL(process.argv[3] ?? `${process.cwd()}/index.circuit.tsx`).href)
  // Laying the board out once fills anything SILK_LAYOUT reads from it, such as test pads' names.
  board.default()
  const { SILK_LAYOUT } = board
  const file = process.argv[2] ?? `${process.cwd()}/dist/index/circuit.json`
  const json = JSON.parse(await Bun.file(file).text())
  let failed = false
  for (const layer of ["top", "bottom"]) {
    const { faults, texts } = checkLayout(json, SILK_LAYOUT, layer)
    failed ||= faults.length > 0
    console.log(`${layer}: ${texts} texts, ${faults.length} faults`)
    if (faults.length) console.error(faults.join("\n"))
  }
  if (failed) process.exit(1)
}

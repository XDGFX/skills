/// <reference types="node" />
// Checks a built circuit.json's silk against JLC's rules: every stroke at least 0.15 mm wide, at
// least 0.15 mm from bare copper and holes, and clear of the board edge. JLC clips silk that
// crosses a pad, which leaves broken letters and art, and may not print a thinner line. The
// footprints' own outlines are read too, unless the board waives a part by name with a reason.
// Ported from Blade Reader's board/scripts/silk.ts.
//
// Usage, from a board's directory: bun <kit>/silk-check.ts [circuit.json] [top|bottom]. The
// board's tests run it too.

import { readFileSync } from "node:fs"

/** JLC's floor is 0.15 from pads (0.25 recommended); the art keeps 0.45, the lettering less. */
export const PAD_CLEARANCE = 0.15
export const EDGE_CLEARANCE = 0.3
/** JLC's narrowest silk line. */
export const MIN_LINE = 0.15

export type SilkCheckOptions = {
  /**
   * Parts whose footprint silk goes unchecked, by designator, each with the reason, which the
   * report carries: `{ U3: "module's courtyard outline; JLC is told to drop it" }`.
   */
  waive?: Record<string, string>
  /** The faces to check. */
  layers?: string[]
  /** Least air between a stroke's ink and bare copper or a hole, mm. */
  padClearance?: number
  /** Least air between a stroke's ink and the board's edge, mm. */
  edgeClearance?: number
}

type Pt = { x: number; y: number }
type Poly = Pt[]
type Box = [number, number, number, number]

const circle = (cx: number, cy: number, r: number, n = 32): Poly =>
  Array.from({ length: n }, (_, i) => ({ x: cx + r * Math.cos((2 * Math.PI * i) / n), y: cy + r * Math.sin((2 * Math.PI * i) / n) }))
const rect = (cx: number, cy: number, w: number, h: number, deg = 0): Poly => {
  const a = (deg * Math.PI) / 180
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => ({
    x: cx + x * Math.cos(a) - y * Math.sin(a),
    y: cy + x * Math.sin(a) + y * Math.cos(a),
  }))
}

/** A pill: a rectangle with fully rounded ends, w along x before rotating. */
const pill = (cx: number, cy: number, w: number, h: number, deg = 0): Poly => {
  const r = Math.min(w, h) / 2
  const [dx, dy] = [w / 2 - r, h / 2 - r]
  const corners = [[dx, dy, 0], [-dx, dy, 90], [-dx, -dy, 180], [dx, -dy, 270]]
  const pts = corners.flatMap(([x, y, a0]) =>
    Array.from({ length: 9 }, (_, i) => {
      const a = ((a0 + (90 * i) / 8) * Math.PI) / 180
      return { x: x + r * Math.cos(a), y: y + r * Math.sin(a) }
    }),
  )
  const a = (deg * Math.PI) / 180
  return pts.map((p) => ({ x: cx + p.x * Math.cos(a) - p.y * Math.sin(a), y: cy + p.x * Math.sin(a) + p.y * Math.cos(a) }))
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
const inside = (p: Pt, poly: Poly) => {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]]
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c
  }
  return c
}
const bounds = (pts: Poly, g = 0): Box => {
  const xs = pts.map((p) => p.x)
  const ys = pts.map((p) => p.y)
  return [Math.min(...xs) - g, Math.min(...ys) - g, Math.max(...xs) + g, Math.max(...ys) + g]
}
const overlap = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]

/** Each pcb_component's designator. */
function partNames(circuit: any[]): Map<string, string> {
  const names = new Map(circuit.filter((e) => e.type === "source_component").map((s) => [s.source_component_id, s.name]))
  return new Map(circuit.filter((e) => e.type === "pcb_component").map((c) => [c.pcb_component_id, names.get(c.source_component_id)]))
}

/**
 * The silk strokes in a circuit, each a polyline with its half-width. `part` names the footprint a
 * stroke came with; a stroke the board draws itself has none.
 */
type Stroke = { layer: string; pts: Poly; half: number; part?: string }
function strokes(circuit: any[]): Stroke[] {
  const out: Stroke[] = []
  const owner = partNames(circuit)
  const ours = (e: any) => (e.pcb_component_id ? (owner.get(e.pcb_component_id) ?? "?") : undefined)
  for (const e of circuit) {
    if (e.type === "pcb_silkscreen_line")
      out.push({ layer: e.layer, pts: [{ x: e.x1, y: e.y1 }, { x: e.x2, y: e.y2 }], half: e.stroke_width / 2, part: ours(e) })
    else if (e.type === "pcb_silkscreen_path")
      out.push({ layer: e.layer, pts: e.route, half: e.stroke_width / 2, part: ours(e) })
    else if (e.type === "pcb_silkscreen_circle") {
      const c = circle(e.center.x, e.center.y, e.radius, 48)
      out.push({ layer: e.layer, pts: [...c, c[0]], half: e.stroke_width / 2, part: ours(e) })
    } else if (e.type === "pcb_silkscreen_rect") {
      const r = rect(e.center.x, e.center.y, e.width, e.height)
      out.push({ layer: e.layer, pts: [...r, r[0]], half: e.stroke_width / 2, part: ours(e) })
    }
  }
  return out
}

/** Copper the mask leaves bare, and holes, as polygons on the layers they show on. */
type Bare = { what: string; layers: string[]; poly: Poly; box: Box }
function bareCopper(circuit: any[]): Bare[] {
  const owner = partNames(circuit)
  const out: Bare[] = []
  const add = (what: string, layers: string[], poly: Poly) => out.push({ what, layers, poly, box: bounds(poly) })
  for (const e of circuit) {
    const who = owner.get(e.pcb_component_id) ?? "?"
    if (e.type === "pcb_smtpad") {
      const poly =
        e.shape === "circle" ? circle(e.x, e.y, e.radius)
        : e.shape === "polygon" ? e.points
        : rect(e.x, e.y, e.width, e.height, e.ccw_rotation ?? 0)
      add(`${who} pad`, [e.layer], poly)
    } else if (e.type === "pcb_plated_hole") {
      const poly =
        e.outer_diameter ? circle(e.x, e.y, e.outer_diameter / 2)
        : e.rect_pad_width ? rect(e.x, e.y, e.rect_pad_width, e.rect_pad_height, e.rect_ccw_rotation ?? e.ccw_rotation ?? 0)
        : e.shape === "pill" ? pill(e.x, e.y, e.outer_width, e.outer_height, e.ccw_rotation ?? 0)
        : rect(e.x, e.y, e.outer_width, e.outer_height, e.ccw_rotation ?? 0)
      add(`${who} hole`, ["top", "bottom"], poly)
    } else if (e.type === "pcb_hole") {
      add("hole", ["top", "bottom"], circle(e.x, e.y, (e.hole_diameter ?? e.hole_width) / 2))
    } else if (e.type === "pcb_soldermask_opening" && e.points) {
      // The load runs' bare copper: an opening in the mask over a pour.
      add("bare copper", [e.layer], e.points)
    }
  }
  return out
}

export type SilkReport = {
  faults: string[]
  checked: number
  closest: number
  /** The parts waived, each with its reason and how many of its strokes went unchecked. */
  waived: { part: string; reason: string; strokes: number }[]
}

/**
 * Every fault in a circuit's silk on `layers`: the board's own and every footprint's, less the
 * parts in `waive`. A waiver naming a part with no silk is a fault, so none outlives its part.
 */
export function checkSilk(
  circuit: any[],
  { waive = {}, layers = ["top", "bottom"], padClearance = PAD_CLEARANCE, edgeClearance = EDGE_CLEARANCE }: SilkCheckOptions = {},
): SilkReport {
  const bare = bareCopper(circuit)
  const board = circuit.find((e) => e.type === "pcb_board")
  const [bw, bh] = [board.width, board.height]
  const [cx, cy] = [board.center?.x ?? 0, board.center?.y ?? 0]
  const faults: string[] = []
  const at = (p: Pt) => `(${p.x.toFixed(2)}, ${p.y.toFixed(2)})`
  let closest = Infinity
  const onLayers = strokes(circuit).filter((s) => layers.includes(s.layer))
  const waived = Object.entries(waive).map(([part, reason]) => ({
    part,
    reason,
    strokes: onLayers.filter((s) => s.part === part).length,
  }))
  for (const w of waived) if (!w.strokes) faults.push(`waiver for ${w.part} matches no footprint silk; drop it`)
  const all = onLayers.filter((s) => !(s.part && s.part in waive))
  for (const s of all) {
    const who = s.part ? `${s.part}'s footprint ` : ""
    // A hair under, so 0.15 written as a sum of floats still passes.
    if (2 * s.half < MIN_LINE - 1e-6)
      faults.push(`${s.layer} ${who}silk at ${at(s.pts[0])} is ${(2 * s.half).toFixed(3)} mm wide, under ${MIN_LINE}`)
    const b = bounds(s.pts, s.half + padClearance)
    for (const c of bare) {
      if (!c.layers.includes(s.layer) || !overlap(b, c.box)) continue
      let d = inside(s.pts[0], c.poly) ? 0 : Infinity
      for (let i = 0; d > 0 && i + 1 < s.pts.length; i++)
        for (let j = 0; j < c.poly.length; j++)
          d = Math.min(d, segSeg(s.pts[i], s.pts[i + 1], c.poly[j], c.poly[(j + 1) % c.poly.length]))
      if (s.pts.length === 1) for (let j = 0; j < c.poly.length; j++) d = Math.min(d, segDist(s.pts[0], c.poly[j], c.poly[(j + 1) % c.poly.length]))
      d -= s.half
      closest = Math.min(closest, d)
      if (d < padClearance - 1e-6) faults.push(`${s.layer} ${who}silk at ${at(s.pts[0])} is ${d.toFixed(3)} mm from ${c.what}`)
    }
    // The outline is a rounded rectangle; its straight edges are what silk comes near.
    for (const p of s.pts) {
      const e = Math.min(bw / 2 - Math.abs(p.x - cx), bh / 2 - Math.abs(p.y - cy)) - s.half
      if (e < edgeClearance) {
        faults.push(`${s.layer} ${who}silk at ${at(p)} is ${e.toFixed(3)} mm from the board edge`)
        break
      }
    }
  }
  return { faults: [...new Set(faults)], checked: all.length, closest, waived }
}

if (import.meta.main) {
  const file = process.argv[2] ?? `${process.cwd()}/dist/index/circuit.json`
  const layers = process.argv[3] ? [process.argv[3]] : undefined
  const { faults, checked, closest } = checkSilk(JSON.parse(readFileSync(file, "utf8")), { layers })
  // The CLI waives nothing: a board's waivers live in its test, beside their reasons.
  console.log(`silk: checked ${checked} strokes; closest bare copper ${closest.toFixed(3)} mm`)
  if (faults.length) {
    console.error(faults.join("\n"))
    process.exit(1)
  }
}

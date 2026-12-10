// Checks a built circuit.json for parts that collide. A module rides on female headers, 8.5 mm
// unless told otherwise, so anything taller than that, less the module's own underside parts and a
// margin, must keep its body and its upright leads outside the module's real outline. And no two
// hand-fitted bodies, DIP sockets and module headers among them, may overlap at their datasheet
// maximum sizes. Each board's test gives its parts' heights and its modules.

export type Pt = { x: number; y: number }
type Box = { x0: number; x1: number; y0: number; y1: number }

/**
 * The default female header a module sits in, 8.5 mm tall: such as a 1 × 15 (LCSC C7499333) or a
 * 1 × 8 (C18078131).
 */
export const SOCKET = 8.5
/** Air kept between a part's top and a module's underside, mm. */
export const MARGIN = 0.5

/** The header height under every module and the air kept under each, mm. */
export type UnderOptions = { socket?: number; margin?: number }

/**
 * Where a part's body stands over its pads:
 * - `grow`: its pads' extent grown this far every way;
 * - `along`/`across`: its pads' extent grown along their line and across it;
 * - `pads`: a round body or upright lead of this radius over each pad, by pad number;
 * - `round`: a round body of this radius centred on its pads, such as an upright can;
 * - `box`: a body reaching this far each way, in board axes, from its pads' centre, for one that
 *   stands off its leads on one side, such as a TO-220's tab or a TO-92's round back.
 */
export type Body =
  | { grow: number }
  | { along: number; across: number }
  | { pads: Record<string, number> }
  | { round: number }
  | { box: { left: number; right: number; down: number; up: number } }
/**
 * A part type: its height above the board in mm, its body, and where the height comes from.
 * `exact`: the body is the part's datasheet maximum, not a rough envelope, so it is checked
 * against its exact neighbours' bodies and the modules' header strips as well as under the modules.
 */
export type Height = { h: number; body: Body; source: string; exact?: boolean }

/**
 * A socketed module: its real board as its pads' extent grown to each side (board axes, mm), and
 * the height of the parts on its own underside.
 */
export type Module = { name: string; underside: number; grow: { left: number; right: number; down: number; up: number } }

const boxOf = (pts: Pt[]): Box => ({
  x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)),
  y0: Math.min(...pts.map((p) => p.y)), y1: Math.max(...pts.map((p) => p.y)),
})
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1
const circleIn = (c: Pt, r: number, b: Box) => {
  const dx = Math.max(b.x0 - c.x, 0, c.x - b.x1)
  const dy = Math.max(b.y0 - c.y, 0, c.y - b.y1)
  return Math.hypot(dx, dy) < r
}

type Holes = { name: string; holes: { at: Pt; pad: string }[] }

/** Every part's plated holes, by its designator, with each hole's pad number. */
export function holesByPart(json: any[]): Holes[] {
  const names = new Map(json.filter((e) => e.type === "source_component").map((e) => [e.source_component_id, e.name]))
  const parts = new Map<string, Holes>()
  for (const c of json.filter((e) => e.type === "pcb_component")) {
    const name = names.get(c.source_component_id)
    const holes = json.filter((e) => e.type === "pcb_plated_hole" && e.pcb_component_id === c.pcb_component_id)
    if (!name || !holes.length) continue
    parts.set(name, {
      name,
      holes: holes.map((h) => {
        const hint = (h.port_hints ?? []).find((p: string) => /^(pin)?\d+$/.test(p)) ?? ""
        return { at: { x: h.x, y: h.y }, pad: hint.replace("pin", "") }
      }),
    })
  }
  return [...parts.values()]
}

/** A module's real board on this layout. */
export function moduleBox(json: any[], m: Module): Box {
  const part = holesByPart(json).find((p) => p.name === m.name)
  if (!part) throw new Error(`no module ${m.name}`)
  const b = boxOf(part.holes.map((h) => h.at))
  return { x0: b.x0 - m.grow.left, x1: b.x1 + m.grow.right, y0: b.y0 - m.grow.down, y1: b.y1 + m.grow.up }
}

/**
 * Each part taller than the room under a module whose body or upright lead stands inside the
 * module's outline, and each through-hole part `typeOf` gives no height.
 */
export function checkUnderModules(
  json: any[],
  modules: Module[],
  typeOf: (name: string) => Height | "module" | undefined,
  { socket = SOCKET, margin = MARGIN }: UnderOptions = {},
) {
  const faults: string[] = []
  const missing: string[] = []
  const parts = holesByPart(json)
  for (const m of modules) {
    const room = socket - m.underside - margin
    const outline = moduleBox(json, m)
    for (const p of parts) {
      if (p.name === m.name) continue
      const t = typeOf(p.name)
      if (t === "module") continue
      if (!t) {
        if (!missing.includes(p.name)) missing.push(p.name)
        continue
      }
      if (t.h <= room) continue
      const inside = bodyOf(p, t).some((s) => ("r" in s ? circleIn(s.c, s.r, outline) : overlaps(s, outline)))
      if (inside) faults.push(`${p.name}, ${t.h} mm tall, stands under ${m.name}, which leaves ${room.toFixed(1)} mm`)
    }
  }
  return { faults, missing, checked: parts.length }
}

type Circle = { c: Pt; r: number }
type Shape = Box | Circle

/** A part's body in plan, as boxes and circles. */
function bodyOf(p: Holes, t: Height): Shape[] {
  if ("pads" in t.body) {
    const r = t.body.pads
    return p.holes.map((h) => {
      if (!(h.pad in r)) throw new Error(`${p.name}: no body given for pad ${h.pad}`)
      return { c: h.at, r: r[h.pad] }
    })
  }
  const pads = boxOf(p.holes.map((h) => h.at))
  const mid = { x: (pads.x0 + pads.x1) / 2, y: (pads.y0 + pads.y1) / 2 }
  if ("round" in t.body) return [{ c: mid, r: t.body.round }]
  if ("box" in t.body) {
    const b = t.body.box
    return [{ x0: mid.x - b.left, x1: mid.x + b.right, y0: mid.y - b.down, y1: mid.y + b.up }]
  }
  const alongX = pads.x1 - pads.x0 >= pads.y1 - pads.y0
  const [gx, gy] = "grow" in t.body ? [t.body.grow, t.body.grow]
    : alongX ? [t.body.along, t.body.across] : [t.body.across, t.body.along]
  return [{ x0: pads.x0 - gx, x1: pads.x1 + gx, y0: pads.y0 - gy, y1: pads.y1 + gy }]
}

/** The air between two shapes, mm; negative where they overlap. */
function gapOf(a: Shape, b: Shape): number {
  if ("r" in a && "r" in b) return Math.hypot(a.c.x - b.c.x, a.c.y - b.c.y) - a.r - b.r
  if ("r" in a || "r" in b) {
    const [c, box] = ("r" in a ? [a, b] : [b, a]) as [Circle, Box]
    const dx = Math.max(box.x0 - c.c.x, c.c.x - box.x1)
    const dy = Math.max(box.y0 - c.c.y, c.c.y - box.y1)
    return (dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy)) - c.r
  }
  const dx = Math.max(a.x0 - b.x1, b.x0 - a.x1)
  const dy = Math.max(a.y0 - b.y1, b.y0 - a.y1)
  return dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy)
}

/** A module's female header strips: a 2.54 mm cell round each of its pins. */
const HEADER_CELL = 1.27

/**
 * Each pair of exact bodies, modules' header strips among them, that come closer than `air` mm,
 * with the air between every pair. Every body stands on the board, so any overlap in plan is a
 * collision whatever the two heights.
 */
export function checkBetweenParts(json: any[], typeOf: (name: string) => Height | "module" | undefined, air = 0) {
  const bodies: { name: string; shapes: Shape[] }[] = []
  for (const p of holesByPart(json)) {
    const t = typeOf(p.name)
    if (t === undefined || (t !== "module" && !t.exact)) continue
    const shapes = t === "module"
      ? p.holes.map((h) => ({ x0: h.at.x - HEADER_CELL, x1: h.at.x + HEADER_CELL, y0: h.at.y - HEADER_CELL, y1: h.at.y + HEADER_CELL }))
      : bodyOf(p, t)
    bodies.push({ name: p.name, shapes })
  }
  const faults: string[] = []
  const gaps: Record<string, number> = {}
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      let g = Infinity
      for (const a of bodies[i].shapes) for (const b of bodies[j].shapes) g = Math.min(g, gapOf(a, b))
      const pair = `${bodies[i].name}–${bodies[j].name}`
      gaps[pair] = g
      if (g < air) faults.push(`${pair}: ${g < 0 ? `overlap ${(-g).toFixed(2)}` : `${g.toFixed(2)} of air`} mm`)
    }
  }
  return { faults, gaps, checked: bodies.length }
}

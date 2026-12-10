// Every corner of 90° or tighter in a hand-drawn run becomes a 45° chamfer (Cal's rule: no
// right-angle trace corners). Pure geometry, so the tests can run it without a build.

export type Pt = { x: number; y: number }

/**
 * A run's copper on one layer, from one fixed end to the other (a pad or a via): the ends stay
 * where they are, and each interior point is a corner. `leg` is how far each side of a corner the
 * chamfer starts, before the room on the run's own segments shortens it.
 */
export type Line = { pts: Pt[]; w: number; layer: string; leg?: number }

/** Room left on a segment between two chamfered corners, so neither chamfer meets the other. */
const SHARE = 0.45
/** The legs of corners whose lanes keep their pitch through the bend grow by this per mm of pitch. */
const CONCENTRIC = 2 - Math.SQRT2
/** The farthest apart two corners of one bus stand, along their shared bisector. */
const BUS_REACH = 3.6
const EPS = 1e-6

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y })
const len = (a: Pt) => Math.hypot(a.x, a.y)
const unit = (a: Pt): Pt => {
  const l = len(a)
  return { x: a.x / l, y: a.y / l }
}
const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y
const cross = (a: Pt, b: Pt) => a.x * b.y - a.y * b.x
const segDist = (p: Pt, a: Pt, b: Pt) => {
  const d = sub(b, a)
  const t = Math.max(0, Math.min(1, dot(sub(p, a), d) / (dot(d, d) || 1)))
  return len(sub(p, { x: a.x + t * d.x, y: a.y + t * d.y }))
}

/** The leg that leaves a trace of width `w` inside its unchamfered copper: for runs in a pour. */
export const flushLeg = (w: number) => w * (1 - Math.SQRT1_2)

/** The points with repeats and straight-through points dropped. */
export function clean(pts: Pt[]): Pt[] {
  const out: Pt[] = []
  for (const p of pts) {
    if (out.length && len(sub(p, out[out.length - 1])) < EPS) continue
    if (out.length >= 2) {
      const [a, b] = [out[out.length - 2], out[out.length - 1]]
      const [u, v] = [sub(b, a), sub(p, b)]
      if (Math.abs(cross(u, v)) < EPS * len(u) * len(v) && dot(u, v) > 0) out.pop()
    }
    out.push(p)
  }
  return out
}

/** Each interior point's angle between its two segments, in degrees: 180 is straight on. */
export function interiorAngles(pts: Pt[]): number[] {
  const out: number[] = []
  for (let i = 1; i < pts.length - 1; i++) {
    const [u, v] = [sub(pts[i - 1], pts[i]), sub(pts[i + 1], pts[i])]
    if (len(u) < EPS || len(v) < EPS) continue
    out.push((Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (len(u) * len(v))))) * 180) / Math.PI)
  }
  return out
}

type Corner = { line: number; i: number; at: Pt; a: Pt; b: Pt; room: number; want: number; leg: number; join: boolean }

/**
 * Every line with its corners of 90° or tighter chamfered. Square corners that stand on one
 * bisector, turning the same way on the same layer, are one bus: the outer lanes' legs grow so
 * the chamfers keep the lanes' pitch. Where another run ends or a via stands (`joins`) on a corner's
 * leg, the chamfer starts there; on the corner itself, it is cut only within its own copper.
 */
export function chamferLines(lines: Line[], joins: Pt[] = []): Pt[][] {
  const cleaned = lines.map((l) => clean(l.pts))
  const corners: Corner[] = []
  cleaned.forEach((pts, li) => {
    const sharp = (i: number) => i > 0 && i < pts.length - 1 && dot(unit(sub(pts[i], pts[i - 1])), unit(sub(pts[i + 1], pts[i]))) < EPS
    for (let i = 1; i < pts.length - 1; i++) {
      if (!sharp(i)) continue
      const room = (j: number) => {
        const l = len(sub(pts[i], pts[j]))
        return j === 0 || j === pts.length - 1 ? l : l * SHARE
      }
      const line = lines[li]
      let want = line.leg ?? 2 * line.w
      // A join on either leg short of the chamfer's start: the chamfer starts there instead.
      const onLeg = joins.flatMap((q) => [i - 1, i + 1].some((j) => segDist(q, pts[i], pts[j]) < 1e-6) ? [len(sub(q, pts[i]))] : [])
      const join = onLeg.some((d) => d < want)
      if (join) want = Math.max(flushLeg(line.w), Math.min(...onLeg))
      corners.push({
        line: li, i, at: pts[i], a: unit(sub(pts[i], pts[i - 1])), b: unit(sub(pts[i + 1], pts[i])),
        room: Math.min(room(i - 1), room(i + 1)), want, leg: 0, join,
      })
    }
  })

  // Buses: square corners on one layer, turning the same way, whose points share a bisector.
  const square = (c: Corner) => Math.abs(dot(c.a, c.b)) < 1e-3
  const parent = corners.map((_, i) => i)
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])))
  const inward = (c: Corner) => unit(sub(c.b, c.a))
  for (let i = 0; i < corners.length; i++) {
    for (let k = i + 1; k < corners.length; k++) {
      const [c, d] = [corners[i], corners[k]]
      if (!square(c) || !square(d) || c.join || d.join || c.line === d.line) continue
      if (lines[c.line].layer !== lines[d.line].layer) continue
      if (len(sub(c.a, d.a)) > 1e-3 || len(sub(c.b, d.b)) > 1e-3) continue
      const off = sub(d.at, c.at)
      if (len(off) > BUS_REACH || Math.abs(cross(off, inward(c))) > 0.01) continue
      parent[find(i)] = find(k)
    }
  }
  const groups = new Map<number, Corner[]>()
  corners.forEach((c, i) => groups.set(find(i), [...(groups.get(find(i)) ?? []), c]))
  for (const group of groups.values()) {
    if (group.length === 1) {
      group[0].leg = Math.min(group[0].want, group[0].room)
      continue
    }
    // How far each lane stands outside the innermost, square to its runs.
    const out = (c: Corner) => -dot(c.at, inward(c))
    const inner = Math.min(...group.map(out))
    const pitch = (c: Corner) => (out(c) - inner) / Math.SQRT2
    const base = Math.min(Math.max(...group.map((c) => c.want)), ...group.map((c) => c.room - CONCENTRIC * pitch(c)))
    if (base >= Math.min(...group.map((c) => flushLeg(lines[c.line].w)))) {
      for (const c of group) c.leg = base + CONCENTRIC * pitch(c)
    } else {
      for (const c of group) c.leg = Math.min(c.want, c.room)
    }
  }

  return cleaned.map((pts, li) => {
    const mine = new Map(corners.filter((c) => c.line === li).map((c) => [c.i, c]))
    const res: Pt[] = []
    pts.forEach((p, i) => {
      const c = mine.get(i)
      if (!c || c.leg < EPS) return res.push(p)
      res.push({ x: p.x - c.a.x * c.leg, y: p.y - c.a.y * c.leg }, { x: p.x + c.b.x * c.leg, y: p.y + c.b.y * c.leg })
    })
    return clean(res)
  })
}

/** One path chamfered on its own. */
export const chamferPath = (pts: Pt[], w: number, leg?: number): Pt[] => chamferLines([{ pts, w, layer: "", leg }])[0]

/**
 * Every bend of 90° or tighter in a built board's traces, as "layer x,y angle°". A point on a
 * pad's centre is a run touching that pad on its way, not a bend.
 */
export function squareBends(json: any[]): string[] {
  const pads = json.filter((e) => e.type === "pcb_plated_hole" || e.type === "pcb_smtpad")
  const onPad = (p: Pt) => pads.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1e-3)
  return json.filter((e) => e.type === "pcb_trace").flatMap((t) => {
    const found: string[] = []
    let run: any[] = []
    const check = () => {
      const pts = clean(run)
      interiorAngles(pts).forEach((a, i) => {
        const p = pts[i + 1]
        if (a <= 90 + 1e-6 && !onPad(p)) found.push(`${run[0].layer} ${p.x.toFixed(2)},${p.y.toFixed(2)} ${a.toFixed(0)}°`)
      })
    }
    for (const p of t.route) {
      if (p.route_type !== "wire" || (run.length && run[0].layer !== p.layer)) {
        check()
        run = []
      }
      if (p.route_type === "wire") run.push(p)
    }
    check()
    return found
  })
}

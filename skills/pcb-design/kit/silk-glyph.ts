// Fills a glyph's outline with round-ended strokes of one width, so that nothing printed is
// narrower than that width. Where the glyph is at least a stroke thick, the ink lands on its
// outline; where it is thinner, as Plex Mono's stems and bars are at small cap heights, a stroke
// runs down the middle and the part prints a stroke wide, grown evenly on both sides.
//
// The ink is the glyph's opening by the stroke (every point a full stroke fits), plus a stroke along
// the glyph's medial axis where the glyph is thinner than that. Corners of 90° or more are left
// rounded by the stroke, not grown; tips sharper than 60° are grown to a stroke's round end.

export type Pt = { x: number; y: number }
export type Seg = [Pt, Pt]
type Edge = [Pt, Pt]

const STEP = 0.005 // sample spacing along a scanline, mm
const RIDGE_PITCH = 0.02 // scanline spacing when tracing the middle of thin parts, mm
const FILL_PITCH = 0.07 // scanline spacing when filling thick parts, mm; under a stroke
// Middle lines are traced until the glyph is this much more than a stroke from its outline, mm:
// the fill's scanlines can slip through a band of centres narrower than twice their pitch.
const RIDGE_UNTIL = FILL_PITCH
const SIMPLIFY = 0.002 // how far a traced middle line may be straightened, mm
// A medial point is kept when its two nearest boundary points lie at least this far apart, seen
// from it (cos 120°): opposite sides of a stroke, or a tip sharper than 60°, but not a corner.
const OBJECT_COS = -0.5
// A scanline traces only the stretches of middle line it crosses at 30° or more.
const CROSSING = 0.5

/** The rings' edges, less the zero-width cuts that join a counter to its outline. */
function boundary(rings: Pt[][]): Edge[] {
  const key = (a: Pt, b: Pt) => `${a.x.toFixed(6)},${a.y.toFixed(6)},${b.x.toFixed(6)},${b.y.toFixed(6)}`
  const edges = new Map<string, Edge>()
  for (const ring of rings)
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = [ring[i], ring[(i + 1) % ring.length]]
      if (a.x === b.x && a.y === b.y) continue
      const back = key(b, a)
      if (edges.has(back)) edges.delete(back)
      else edges.set(key(a, b), [a, b])
    }
  return [...edges.values()]
}

/** The nearest boundary point to p, and its distance. */
function nearest(edges: Edge[], p: Pt): { d: number; f: Pt } {
  let best = { d: Infinity, f: p }
  for (const [a, b] of edges) {
    const [dx, dy] = [b.x - a.x, b.y - a.y]
    const l = dx * dx + dy * dy
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l))
    const f = { x: a.x + t * dx, y: a.y + t * dy }
    const d = Math.hypot(p.x - f.x, p.y - f.y)
    if (d < best.d) best = { d, f }
  }
  return best
}

/** Where the line y = c lies inside the edges, even-odd, as [left, right] spans. */
function spans(edges: Edge[], c: number): [number, number][] {
  const xs: number[] = []
  for (const [a, b] of edges)
    if (a.y <= c !== b.y <= c) xs.push(a.x + ((c - a.y) / (b.y - a.y)) * (b.x - a.x))
  xs.sort((p, q) => p - q)
  const out: [number, number][] = []
  for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 1e-9) out.push([xs[i], xs[i + 1]])
  return out
}

/** n lines evenly across (lo, hi), no further apart than `pitch`, none on the ends. */
const lines = (lo: number, hi: number, pitch: number) => {
  const n = Math.max(1, Math.ceil((hi - lo) / pitch))
  return Array.from({ length: n }, (_, i) => lo + ((i + 0.5) * (hi - lo)) / n)
}

/** Douglas–Peucker: the polyline with every point within `tol` of the straight line dropped. */
function simplify(pts: Pt[], tol: number): Pt[] {
  if (pts.length < 3) return pts
  const [a, b] = [pts[0], pts[pts.length - 1]]
  const [dx, dy] = [b.x - a.x, b.y - a.y]
  const l = Math.hypot(dx, dy)
  let [far, at] = [0, 0]
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]
    const d = l ? Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / l : Math.hypot(p.x - a.x, p.y - a.y)
    if (d > far) [far, at] = [d, i]
  }
  if (far <= tol) return [a, b]
  return [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)]
}

/**
 * One direction's strokes, on horizontal scanlines: runs where a whole stroke fits, and the
 * middle line of anything thinner, traced where the scanlines cross it.
 */
function pass(edges: Edge[], r: number): Seg[] {
  const D = (x: number, y: number) => nearest(edges, { x, y }).d
  const ys = edges.flatMap(([a]) => [a.y])
  const [lo, hi] = [Math.min(...ys), Math.max(...ys)]
  const out: Seg[] = []

  // A stroke's width in from each horizontal edge too, so a square corner's last stroke sits on it.
  const flats = edges.filter(([a, b]) => a.y === b.y).flatMap(([a]) => [a.y + r, a.y - r])
  const fill = [...new Set([...lines(lo, hi, FILL_PITCH), ...flats.filter((y) => y > lo && y < hi)])]
  for (const y of fill)
    for (const [a, b] of spans(edges, y)) {
      const n = Math.max(2, Math.ceil((b - a) / STEP))
      const xs = Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
      const fits = xs.map((x) => D(x, y) >= r - 1e-9)
      // Each run's ends found to a micron between a sample that fits and one that doesn't.
      const edge = (inX: number, outX: number) => {
        for (let k = 0; k < 12; k++) {
          const m = (inX + outX) / 2
          if (D(m, y) >= r - 1e-9) inX = m
          else outX = m
        }
        return inX
      }
      for (let i = 0; i <= n; i++) {
        if (!fits[i] || (i > 0 && fits[i - 1])) continue
        let j = i
        while (j < n && fits[j + 1]) j++
        const l = i > 0 ? edge(xs[i], xs[i - 1]) : xs[i]
        const rr = j < n ? edge(xs[j], xs[j + 1]) : xs[j]
        out.push([{ x: l, y }, { x: rr, y }])
      }
    }

  // Middle-line crossings, one list per scanline.
  const rows: Pt[][] = []
  const h = STEP / 2
  for (const y of lines(lo, hi, RIDGE_PITCH)) {
    const row: Pt[] = []
    for (const [a, b] of spans(edges, y)) {
      const n = Math.max(2, Math.ceil((b - a) / STEP))
      const xs = Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
      const ds = xs.map((x, i) => (i === 0 || i === n ? 0 : D(x, y)))
      for (let i = 1; i < n; i++) {
        if (!(ds[i] >= ds[i - 1] && ds[i] > ds[i + 1])) continue
        // The peak between the neighbouring samples, by golden section.
        let [p, q] = [xs[i - 1], xs[i + 1]]
        for (let k = 0; k < 30; k++) {
          const m1 = p + (q - p) * 0.382
          const m2 = p + (q - p) * 0.618
          if (D(m1, y) < D(m2, y)) p = m1
          else q = m2
        }
        const m = { x: (p + q) / 2, y }
        // Nearer the outline than half a stroke is a tip running out, not a stroke to grow.
        const dm = D(m.x, y)
        if (dm < r / 2 || dm > r + RIDGE_UNTIL) continue
        const fl = nearest(edges, { x: Math.max(a, m.x - h), y }).f
        const fr = nearest(edges, { x: Math.min(b, m.x + h), y }).f
        const [vl, vr] = [{ x: fl.x - m.x, y: fl.y - m.y }, { x: fr.x - m.x, y: fr.y - m.y }]
        const [ll, lr] = [Math.hypot(vl.x, vl.y), Math.hypot(vr.x, vr.y)]
        if (!ll || !lr || (vl.x * vr.x + vl.y * vr.y) / (ll * lr) > OBJECT_COS) continue
        const across = Math.hypot(fr.x - fl.x, fr.y - fl.y)
        if (!across || Math.abs(fr.x - fl.x) / across < CROSSING) continue
        row.push(m)
      }
    }
    rows.push(row)
  }

  // Join each crossing to the nearest on the next scanline, and straighten the chains.
  const reach = 2 * RIDGE_PITCH
  const next = rows.map((row, k) => {
    const taken = new Set<number>()
    return row.map((p) => {
      let [best, bi] = [reach, -1]
      ;(rows[k + 1] ?? []).forEach((q, j) => {
        const d = Math.abs(q.x - p.x)
        if (d <= best && !taken.has(j)) [best, bi] = [d, j]
      })
      if (bi >= 0) taken.add(bi)
      return bi
    })
  })
  const hasPrev = rows.map((row) => row.map(() => false))
  next.forEach((row, k) => row.forEach((j) => j >= 0 && (hasPrev[k + 1][j] = true)))
  rows.forEach((row, k) =>
    row.forEach((p, i) => {
      if (hasPrev[k][i]) return
      const chain = [p]
      for (let [kk, ii] = [k, i]; next[kk][ii] >= 0; ) {
        ii = next[kk][ii]
        kk++
        chain.push(rows[kk][ii])
      }
      const s = simplify(chain, SIMPLIFY)
      if (s.length === 1) out.push([s[0], s[0]])
      for (let j = 0; j + 1 < s.length; j++) out.push([s[j], s[j + 1]])
    }),
  )
  return out
}

const swap = (p: Pt): Pt => ({ x: p.y, y: p.x })

/**
 * Strokes `w` wide that fill `rings` (even-odd, counters keyholed or separate), with every printed
 * feature at least `w` wide. Scanlines run both ways: across, they draw vertical edges true and
 * trace steep middle lines; up, the horizontal edges and the shallow ones.
 */
export function glyphStrokes(rings: Pt[][], w: number): Seg[] {
  const edges = boundary(rings)
  if (!edges.length) return []
  const r = w / 2
  const across = pass(edges, r)
  const up = pass(edges.map(([a, b]): Edge => [swap(a), swap(b)]), r).map(([a, b]): Seg => [swap(a), swap(b)])
  return [...across, ...up]
}

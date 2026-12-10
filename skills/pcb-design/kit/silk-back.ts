// Checks the back's lettering against the maker's lockup as settled for the board: the back's
// only SilkText is the lockup's lines, verbatim, each drawn end to end, and the lines stand as one
// block. silk-check.ts and silk-layout.ts already hold every line clear of copper, the edge and
// the art.

import { PLEX_MONO, PLEX_MONO_GLYPHS } from "./silk-font.generated"
import { silkTexts } from "./silk-layout"

const HATCH_W = 0.1
/** How far a line's drawn ink may differ from its letters' width, mm. The hatch misses a slanted
 * corner by a little; a lost letter costs over twice this. */
const WIDTH_SLACK = 0.3

export type LockupLine = { text: string; cap: number; tracking?: number }

/** The ink of `text` from its first letter's left edge to its last's right, as SilkText sets it. */
export function inkWidth({ text, cap, tracking = 0 }: LockupLine) {
  const xs = (ch: string) => (PLEX_MONO_GLYPHS[ch] ?? []).flatMap((r) => r.filter((_, i) => i % 2 === 0))
  const [first, last] = [xs(text[0]), xs(text[text.length - 1])]
  const units = (text.length - 1) * PLEX_MONO.advance + Math.max(...last) - Math.min(...first)
  return (units * cap) / PLEX_MONO.capHeight + (text.length - 1) * tracking + HATCH_W
}

/**
 * Every fault in the back's lettering, given the lockup's lines top first (`expected`) and how
 * they were set (`set`, the generator's LOCKUP_TEXT).
 */
export function checkBackText(circuit: any[], expected: string[], set: LockupLine[]) {
  const faults: string[] = []
  // Top line first. The back is read mirrored: a line's left end, as read, is its box's right edge.
  const back = silkTexts(circuit).filter((t) => t.layer === "bottom").sort((a, b) => b.box[3] - a.box[3])
  const got = back.map((t) => t.text)
  for (const t of got) if (!expected.includes(t)) faults.push(`unexpected: "${t}" on the back`)
  for (const t of expected) if (!got.includes(t)) faults.push(`missing: "${t}" is not on the back`)
  if (!faults.length && got.join("\n") !== expected.join("\n")) faults.push(`order: the back reads ${JSON.stringify(got)}`)
  for (const t of back) {
    const line = set.find((l) => l.text === t.text)
    if (!line) continue
    const [drawn, want] = [t.box[2] - t.box[0], inkWidth(line)]
    if (Math.abs(drawn - want) > WIDTH_SLACK)
      faults.push(`clipped: "${t.text}" is drawn ${drawn.toFixed(2)} mm wide, its letters ${want.toFixed(2)} mm`)
  }
  // One block: every line starts on one left edge, one pitch apart, no more than two caps.
  const lefts = back.map((t) => t.box[2])
  if (Math.max(...lefts) - Math.min(...lefts) > WIDTH_SLACK) faults.push(`block: the lines' left ends wander, ${lefts.map((x) => x.toFixed(2)).join(", ")}`)
  const pitches = back.slice(1).map((t, i) => back[i].box[1] - t.box[1])
  const cap = Math.max(...set.map((l) => l.cap))
  if (pitches.some((p) => p <= 0 || p > 2 * cap)) faults.push(`block: the lines stand ${pitches.map((p) => p.toFixed(2)).join(", ")} mm apart`)
  return faults
}

import { describe, expect, test } from "bun:test"
import { chamferLines, chamferPath, interiorAngles, type Pt } from "./chamfer"

describe("chamfer", () => {
  test("a square corner becomes two 135° bends, each leg twice the width", () => {
    const w = 0.3
    const out = chamferPath([{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 5 }], w)
    expect(interiorAngles(out).map((a) => Math.round(a))).toEqual([135, 135])
    expect(out[1].x).toBeCloseTo(5 - 2 * w)
    expect(out[2].y).toBeCloseTo(2 * w)
  })

  test("a bus's lanes keep their pitch through the bend", () => {
    // Three lanes east then north, 0.55 apart, the innermost turning first.
    const pitch = 0.55
    const lanes = [0, 1, 2].map((k) => ({
      pts: [{ x: 0, y: -k * pitch }, { x: 10 + k * pitch, y: -k * pitch }, { x: 10 + k * pitch, y: 10 }],
      w: 0.3, layer: "top",
    }))
    const out = chamferLines(lanes)
    // Each lane's chamfer lies on x − y = c; neighbouring lanes' c differ by pitch × √2.
    const c = out.map((pts) => pts[1].x - pts[1].y)
    expect(c[1] - c[0]).toBeCloseTo(pitch * Math.SQRT2)
    expect(c[2] - c[1]).toBeCloseTo(pitch * Math.SQRT2)
  })

  test("a run ending on a corner's leg keeps its end on the copper", () => {
    const join: Pt = { x: 9.8, y: 0 }
    const [out] = chamferLines([{ pts: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], w: 0.3, layer: "top" }], [join])
    expect(out[1]).toEqual(join)
    expect(interiorAngles(out).every((a) => a > 90)).toBe(true)
  })
})

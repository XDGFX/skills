import { describe, expect, test } from "bun:test"
import { checkSilk, MIN_LINE } from "./silk-check"

// A 20 × 20 board with one part, D1, whose footprint brings a stroke of its own, far from copper.
const board = (footprintWidth: number, boardWidth = MIN_LINE) => [
  { type: "pcb_board", width: 20, height: 20, center: { x: 0, y: 0 } },
  { type: "source_component", source_component_id: "s1", name: "D1" },
  { type: "pcb_component", pcb_component_id: "p1", source_component_id: "s1" },
  { type: "pcb_silkscreen_line", pcb_component_id: "p1", layer: "top", x1: -2, y1: 0, x2: 2, y2: 0, stroke_width: footprintWidth },
  { type: "pcb_silkscreen_path", layer: "top", route: [{ x: -2, y: 3 }, { x: 2, y: 3 }], stroke_width: boardWidth },
]

describe("checkSilk", () => {
  test("reads footprint outlines without being asked, and holds them to the line width", () => {
    const { faults, checked } = checkSilk(board(0.12))
    expect(checked).toBe(2)
    expect(faults).toHaveLength(1)
    expect(faults[0]).toContain("D1")
    expect(faults[0]).toContain("0.120 mm wide")
  })

  test("holds the board's own strokes to the line width", () => {
    expect(checkSilk(board(MIN_LINE, 0.1)).faults).toHaveLength(1)
    expect(checkSilk(board(MIN_LINE)).faults).toEqual([])
  })

  test("a waived part goes unchecked and the report carries its reason", () => {
    const reason = "stock outline, redrawn by the board"
    const { faults, checked, waived } = checkSilk(board(0.12), { waive: { D1: reason } })
    expect(faults).toEqual([])
    expect(checked).toBe(1)
    expect(waived).toEqual([{ part: "D1", reason, strokes: 1 }])
  })

  test("a waiver for a part with no silk is a fault", () => {
    expect(checkSilk(board(MIN_LINE), { waive: { R9: "gone" } }).faults).toHaveLength(1)
  })
})

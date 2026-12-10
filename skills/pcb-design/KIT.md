# The kit

The shared board helpers. This folder is the only copy. Boards depend on it with
`"@xdgfx/pcb-kit": "github:XDGFX/skills#<sha>"` and pin a commit, so a change here reaches a
board only when that board's pin is bumped and the board is rebuilt and checked.

To change a helper: edit it here, run `bun test` at the repo root, push, then bump each board's
pin, `bun install`, and confirm each board's tests and fab output. Any output difference must be
the change and nothing else.

## TypeScript (`kit/`, imported as `@xdgfx/pcb-kit/<module>`)

| Module | What it gives a board |
|---|---|
| `chamfer` | `chamferLines`, `chamferPath`: 45° chamfers (legs 2 × width), concentric on buses. `squareBends(circuitJson)` lists bends of 90° or tighter, for a test. |
| `clearance` | `checkUnderModules(json, modules, typeOf, { socket, margin })`: tall parts outside a socketed module's outline. `checkBetweenParts`: bodies apart at datasheet maximum. `moduleBox`, `holesByPart`. |
| `silk` | Silk components: `SilkText` (house font, `tracking`), `SilkStrokes`, `SilkPath` (`layer`, `minRun`), `KnockoutTab`, `DatumRing`, `silkTextInset`, `silkTextSegments`. Letters, dots and tabs are filled with `HATCH_W` (0.15 mm) strokes. |
| `silk-glyph` | `glyphStrokes(rings, w)`: fills a glyph with strokes `w` wide, true to its outline where it is a stroke thick and grown to `w` down the middle where thinner. |
| `silk-font` | IBM Plex Mono 500, outlined into filled polygons. Regenerate it with `scripts/silk_font.py` after widening its `CHARSET`. |
| `silk-check` | `checkSilk(circuit, { waive, layers, padClearance = 0.15, edgeClearance = 0.3 })`: every stroke at least `MIN_LINE` (0.15 mm) wide and off copper, holes, bare copper and the edge, footprint outlines included. `waive` maps a designator to the reason its footprint silk goes unchecked; the report returns `waived`. CLI: `[circuit.json] [top\|bottom]`. |
| `silk-layout` | `checkLayout`: each hand-fitted part named once and beside itself, no duplicate text, nothing over another part. CLI: `[circuit.json] [board.tsx]`. |
| `silk-back` | `checkBackText(circuit, expected)`: the back's text held verbatim. |
| `simulate` | `simulate(check, boardDir)` runs the board's pinned `tsci simulate` on a `checks/*.circuit.tsx` and returns probe traces. Also `samples`, `at`, `si`. |
| `spice-models` | Vendor models shared across boards: `IPP052N06L3`, `npn3904`, `NPN_COLD_WEAK`, `NPN_HOT`. Board-only models stay in the board's `checks/models.ts`. |

## Python (`scripts/`, run from `node_modules/@xdgfx/pcb-kit/skills/pcb-design/scripts/`)

| Script | Job |
|---|---|
| `gerber_zip.py <zip> [--open-paste]` | Finishes the zip in place. It drops the fab layer, BOM and pick-and-place, and fixes the zip dates. With `--open-paste`, it opens paste apertures from 70 % to 90 % for a PCBA order. |
| `jlc_assembly.py` | `circuit.json` to `-bom.csv`, `-cpl.csv` and `-hand-solder.csv`. |
| `silk_font.py` | Writes `kit/silk-font.generated.ts`. |
| `silk_lockup.py` | A maker's lockup for the back, placed by the board's own silk-art generator. Takes a `Maker` (lettermark path, metrics, source, vehicle line), so each project keeps its own values. |
| `silk_geom.py` | Geometry shared by the silk generators (`keyhole`). |

Run the Python with `uv run` and the dependencies the script's header names.

## Not yet in the kit

Blade Reader's post-export fixes (`scripts/paste.ts`, `drill.ts` for split slots, `cpl.ts` for
JLC rotations) and its net-to-net `check-clearance.ts` belong here once Blade Reader moves to a
current tscircuit.

# Fab files and the order

## The Gerber zip

Export only from the board's fab script, which runs `tsci check pcb-style` and
`tsci check shorts` first. Then finish the zip with the kit's `gerber_zip.py`
([`KIT.md`](KIT.md)):

- **Bare-board orders.** Drop the fab-notes layer (it runs past the outline), the BOM and the
  pick-and-place file.
- **Paste, PCBA orders only.** tscircuit's paste apertures are 70 % of the pad side, which is
  about half the area. JLC cuts the stencil from the paste layer as supplied, so pass
  `--open-paste` to open them to 90 %.

Two more things to check by hand, because the script doesn't fix them:

- **Fiducials.** tscircuit's fiducials come out covered by solder mask. Economic PCBA doesn't
  need them, so remove them.
- **Slots.** The export splits slot drills. Blade Reader's `scripts/drill.ts` repairs them.

Commit the zip and render each copper and silk layer from it. That render is what gets
ordered, so look at it, not at the preview.

## Assembly files (PCBA)

- `scripts/jlc_assembly.py` turns `circuit.json` into a BOM, a CPL and a hand-solder list.
- **CPL rotation.** JLC reads the CPL angle against its own package, not yours. Draw footprints
  the way JLC's library lies them, so the CPL needs no offsets, and test pad positions against
  JLC's. Then list each polarity mark's expected direction, and check it in JLC's placement
  preview, which is the final authority. On one board the first upload had both LEDs backwards
  and every SOT-23 at 90°.
- After any placement change, confirm the BOM and CPL regenerate byte for byte when nothing JLC
  places has moved. Moving test points or unplaced parts must leave them unchanged.
- JLC's PCBA minimum is 2 boards, against the one you'll build. Say so on the order page.

## The cart

- One set per build, plus cheap spares of small parts at the supplier's minimum or multiple.
- Nothing the user already owns. The project brief lists it, and you ask the user when it
  doesn't.
- Weigh JLC's extended-part fee (about US$3 per part type per order) against what avoiding it
  costs, and give both sides.
- A sourcing grid runs from every fitted designator on every build to a cart line, at live MOQ
  and multiple. Delete stale per-board BOMs once the combined cart replaces them.
- Price it live and write the total on the order page, marking each figure as live or estimated.
- Record the fab options in the README: mask and silk colour, tented vias, board thickness, and
  copper weight.

## When it's a dev board

Some unknowns can only be measured in the field. Order the board as a dev board, put the unknown
on through-hole values, jumpers, empty footprints or firmware (see the README's *values waiting
on the installation*), and say on the order page that the decision is still open. Ordering a
board doesn't decide anything that is still open.

**Done when** the buyer review in [`REVIEW.md`](REVIEW.md) is settled, and the user has the
total and says go.

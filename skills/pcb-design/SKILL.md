---
name: pcb-design
description: >
    Design, review and order a printed circuit board in tscircuit, in six staged steps from
    requirements to cart, each ending on a check. Use when starting a new PCB, changing a
    board's circuit, parts, placement, routing or silkscreen, simulating a board's input stages,
    reviewing a board before order, or building and checking an order's cart and fab files.
---

# pcb-design

A board is ordered once and then lives in someone's hands for years. It has to be right on paper
before any parts arrive. Every board worked through these stages also turned up faults that
looked fine until someone asked: parts nobody requested, a sensor that couldn't drive its input,
a 5 V signal on a 3.3 V pin, a motor switch with no freewheel path, holes too small for their
leads, bodies that overlapped, autorouted copper. Each rule below comes from one of those.

Four words carry the method:

- **Worst case**: each check is against the extreme the board will actually meet, never the
  typical one.
- **Datasheet maximum**: every dimension and rating comes from the part's own datasheet, at its
  limit.
- **Proposed**: anything an agent thinks the board needs stays proposed until the user chooses
  it.
- **Fresh**: every review is done by an agent that starts with the evidence and none of your
  conclusions.

## Before you start

1. **Read the project brief** ([`PROJECT.md`](PROJECT.md) says what it holds). The repo's
   `AGENTS.md` names where it is. If there is none, write one with the user first.
2. **Load the `tscircuit` skill** for syntax, the CLI and footprints. This skill decides how the
   board is designed, and overrides it in four places:
   - The autorouter is off. Every net is hand-drawn from a routes module, whatever that skill
     says about autorouting.
   - DRC errors are never ignored. A build is clean, or each remaining report is named in the
     README as a known false report.
   - Fab files come from the board's fab script, never from the export UI.
   - `tsci` always runs as the board's pinned copy (`bun run`, `bunx tsci`), never as a global.
3. **Look at the reference boards** the brief names before writing anything new. Most patterns
   already exist.

## The board folder

```
<board>/
  index.circuit.tsx     the board: composes parts, routeRemaining={false}
  values.ts             component values, imported by the board and by checks/
  place.ts              every part position
  routes.tsx            every net's copper; header comment = the channel plan
  imports/ footprints.tsx   tsci-imported parts; hand-drawn footprints
  checks/               <stage>.circuit.tsx simulations, models.ts
  *.test.ts(x)          netlist, simulation, fit, clearance, silk tests (bun test)
  tools/                board-only generators (silk art)
  fab/                  the committed Gerber zip, BOM, CPL
  README.md             the design record: BOARD-README.md
```

Shared helpers come from the **kit**, which lives in this skill and is the only copy. A board
depends on it with `"@xdgfx/pcb-kit": "github:XDGFX/skills#<sha>"` and imports
`@xdgfx/pcb-kit/<module>`. The Python tools run from
`node_modules/@xdgfx/pcb-kit/skills/pcb-design/scripts/`. [`KIT.md`](KIT.md) lists the modules.
When a helper needs a change, change it here and bump every board's pin. Copying a helper into a
board is how the copies drifted apart before.

## Stages

Work them in order. Each one ends on a check you can see. Write the README as you go, using the
sections in [`BOARD-README.md`](BOARD-README.md).

### 1. Requirements

- Every function on the board traces to something the user stated, with a source the brief
  allows. The README's requirements table has the columns function | source | status.
- A function an agent thinks the board needs goes in as *proposed* and is put to the user before
  it is drawn. An earlier plan's parts count as requirements only if the user chose them. Most
  of one A$419 order, against about A$25 expected, was agent-added scope.
- List every load and sensor with its real voltage and current (running, inrush, stall), from
  its own datasheet.
- Write the assumptions down, and cover the other case cheaply, with a jumper or an empty
  footprint, instead of settling it quietly. When an unknown can only be measured in the field,
  the board is a dev board, and says so.
- Rate the board as high as same-price parts allow. Leave out extras nobody asked for.
- Draft the boot-state, failure-mode and wrong-plug tables now. They shape the parts and the
  pinout.

**Done when** every part on the board traces to a requirements row whose status isn't
*proposed*.

### 2. Parts

Check each part at the worst case, on its own datasheet. Size holes and bodies from the
datasheet maximum. Take modules from two sources that agree. Read: [`PARTS.md`](PARTS.md).

**Done when** the parts table has a datasheet link and a worst-case margin for every part that
touches a supply or crosses a voltage domain, a hole table backed by a test, and a fallback for
every part that is short in stock.

### 3. Simulation

Every input stage, divider, clamp, filter and gate drive is simulated headless from `bun test`,
with vendor models, at both temperature corners. Read: [`SIMULATION.md`](SIMULATION.md).

**Done when** each stage's test asserts the pin voltage across the input's full range at both
corners, and the README's figures match.

### 4. Layout, routing and silk

Place deliberately and as a whole, and have a fresh agent propose a cleaner placement before
routing. Hand-route from a channel plan with chamfered bends. Hold physical fit, clearance and
silk in tests. Read: [`LAYOUT.md`](LAYOUT.md), then [`SILK.md`](SILK.md).

**Done when** the checks and every fit, clearance and silk test pass, and you have looked at each
copper and silk layer rendered from the Gerber zip. It is finished when it reads as deliberate
as the best reference board.

### 5. Review

Four fresh themed reviewers (design, fit, copper, fab and sourcing) fill a coverage grid. Fix what they find, put each fix into a test, and
repeat with new reviewers until a pass comes back clean. Read: [`REVIEW.md`](REVIEW.md).

**Done when** a whole pass has no FAIL, and every UNVERIFIED cell is on the *check when the parts
arrive* list or put to the user.

### 6. Fab files and order

Post-process the zip, check the CPL against the fab's own footprints, build the cart, and run the
fresh buyer review across every board in the order. Read: [`FAB.md`](FAB.md), then the buyer
review in [`REVIEW.md`](REVIEW.md).

**Done when** the buyer review is settled, and the user has the total and says go.

## Working with agents

- Run one `tsci build` at a time. Each takes about 1.7 GB.
- Parallel agents pay off for reading, research and review, not for writing one board.
- Write the bring-up and assembly sections before the order, while the reasoning is fresh. They
  are how the user finds out whether the paper was right.

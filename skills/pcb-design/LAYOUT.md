# Stage 4: layout and routing

The bar is a **deliberate** board: one whose every part and run looks chosen, the way a careful
person would draw it. Passing the checks is not the same thing. Blade Reader's board is the
reference ([XDGFX/blade-reader](https://github.com/XDGFX/blade-reader), `board/lib/routes.tsx`).

## Placement

Place before routing, and plan the placement as a whole:

- Functional groups, with parts on a common grid, like parts in rows with one orientation, and
  mirrored placement where the circuit mirrors.
- A fix that moves a part re-plans its group, instead of nudging the part the least distance
  that clears.
- Keep every position in one placement module. Derive pads from it (mirrored for the
  underside), and test it against the built board.
- Turn DIP chips so their pins face their routes, even if the pin-1 notches then point
  different ways. Turning one later moves every pin and redraws every route.
- Put a regulator's decoupling capacitors directly on its IN and OUT pins, with their grounds
  meeting under its ground pin (a loop of about 3 mm), not 20 mm down the rail.
- Before placing a new part, search the space for silk as well as pads and bodies. Otherwise
  the part quietly takes a legend's place.
- Place with the enclosure in mind. Stack the tallest parts (socket, module spacer, module,
  USB plug) at datasheet maximum to set the lid height and plug apertures. Allow for the mated
  plug and its wire bend (about 25 mm), and for latch ramps and module overhang past the edge.
  Measure unknown heights before printing a lid.

**Placement review.** Before routing, start a fresh agent and ask it to propose a cleaner
placement, not to look for faults. Show the user the placement, and start routing once they
are happy with it.

## Physical fit, as tests

Each of these lives in a test, so a later move can't break it silently:

- **Bodies at datasheet maximum.** No body overlaps another in plan, and none comes within
  0.25 mm of another. Use the kit's `clearance` module for socketed modules: any part taller
  than the socket height (less the module's underside parts and 0.5 mm) keeps its body and
  upright leads outside the module outline.
- **Mounting holes.** Only ground pour comes within 3–5 mm of a hole. Cut pours with round
  keepouts, which tscircuit treats as their bounding square. Keep header bodies 5 mm or more
  from hole centres. Design for a button-head bolt with no washer, with no copper under the
  head, and check the head clears nearby sockets.
- **Antennas.** Keep the module's antenna clear on both layers, pours included. Size the
  keep-out from the module datasheet plus the board-end tolerance.
- **Board outline.** Inset the outline by half its line width. Fabs measure the outer edge,
  and a 100.05 mm board drops out of the 100 × 100 mm price tier.

## Routing

The autorouter is off: `routeRemaining={false}` on the board. Every net is drawn from a routes
module whose header comment states the **channel plan**:

- buses and named lanes at a fixed pitch;
- vias by rule;
- a layer convention, such as horizontal runs on top and vertical on the bottom;
- point helpers anchored on part positions, so moving a part takes its runs with it. If the
  positions come from a generated pin file, a test fails while that file is stale.

Placement and the channel plan are one job. Hand routing round a crowded MCU meant re-placing
whole columns.

**Geometry.**

- Use orthogonal and 45° runs only, with every bend chamfered at 45° by the kit's `chamfer`
  module. Legs are twice the trace width.
- Buses chamfer concentrically, so they keep their pitch.
- A test fails on any bend of 90° or tighter.
- Use one width per net class.
- Clearance is 0.25 mm where there is room, 0.15 mm at minimum, and wider where the project
  file asks.

**Vias.**

- Start each saved route on the layer it leaves its pad on. tscircuit's `pcbPath` always starts
  on the top layer, which puts a via beside every through-hole pad that a bottom run leaves.
  Use an explicit port-to-port trace with saved `pcbTracePaths` instead.
- A run between two through-hole pins is plain copper on the back.
- Keep vias at least 1.5 mm from a through-hole pad centre, and test it.

Together these took one board from 43 vias to 5.

**Load copper.**

- Pour high-current copper rather than routing it. The autorouter narrows wide traces, and a
  trace's `thickness` spreads to every connection on its net.
- No logic run crosses a load pour.
- Size the pour by measuring its narrowest cut on the built board against an IPC-2221 width.
  Name the hottest neck in the README, and check that connector pins carry the full rating.
- Where ground is shared, give honest figures for the error it causes (a finite-difference
  solve), instead of calling it a star.

**Sense and analogue.** Keep these runs short and clear of switching copper. Join logic ground
where the shunt returns meet.

**Dangerous bridges.** Where a solder bridge would destroy a part or turn on a load, such as a
TO-220's drain next to its gate:

- hold the pin 0.6 mm or more from other nets, shrinking pads along the row if needed;
- narrow the pour to the pad's own width between pins;
- lap the solder mask 0.06 mm onto pads beside drive lines.

## Pours

- A later pour wins, so order pours deliberately.
- Look for necks and slivers under the fab's 0.10 mm minimum feature by measuring the Gerbers
  (0.05 mm necks and 0.025 mm slivers turned up). Clear them with keepouts that still allow
  traces. Then check that no pour island hangs on by a neck, and that no cut split a net.
  Stitch a fenced-off ground patch back with a top link.
- Pours don't clear round a hand-drawn trace that changes layer. Use saved routes or keepouts
  there.
- tscircuit pours have no thermal relief, so tell the assembler to use a big iron.

## Clearance as a test

- Fab minimums are a floor, not a target. Write a clearance test for the board that sweeps
  every net pair, vias included, because tscircuit's checks don't measure via-to-copper gaps.
- Name each accepted near-miss with its reason, and flag any supply-to-logic pair along with
  the environment it relies on (enclosure, kept dry).
- Courtyards that overlap by design need `placementDrcChecksDisabled`. After any placement
  change, rebuild once without it to catch overlaps nobody meant.

## Checks before export

- The board's fab script runs `tsci check pcb-style` and `tsci check shorts`, and refuses to
  export unless both pass. Plain `tsci export` skips them, and `bun test` doesn't run `shorts`.
- A `--routing-disabled` build overwrites `dist/`, so run the routed checks first.
- Run one `tsci build` at a time. Each takes about 1.7 GB, and parallel agents share a lock.
- Some reports are known to be false:
  - placement draws rotated pads and round lands as squares;
  - courtyard rectangles don't rotate, so use hand-drawn outline courtyards;
  - "routed thinner than requested" fires on hand routes.

  Record each one in the README rather than chasing it.

**Done when** both checks and every fit and clearance test pass, and you have rendered the bare
copper of each layer from the Gerber zip and looked at it. It is finished when it reads as
deliberate as Blade Reader's.

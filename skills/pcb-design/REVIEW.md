# Reviews

There are two reviews, at stage 5 and stage 6, both by **fresh** agents. A reviewer starts from
the evidence, not from your opinion of the board: give it the paths below and nothing about how
it went or what you think of it. An agent handed a conclusion tends to return it confirmed.

## Stage 5: design review

### Steps

1. **Brief the reviewers.** Start four fresh agents in parallel, one per theme below. Give each
   exactly:
   - the path to this skill's `SKILL.md`, plus the stage files for its theme;
   - the project brief;
   - the board folder (code, tests, `checks/`, README, Gerber zip);
   - the datasheet links from the README's parts table;
   - the brief for its theme.

   Ask each to fill its rows of the **coverage grid**. Each cell is OK, FAIL or UNVERIFIED, with
   the evidence (a file and line, a datasheet page, a measurement from the Gerbers). Ask for every
   finding with the change it would make, and for the three findings that matter most.

2. **Act on it.** Fix each finding you agree with, and move each fix into a test so it can't come
   back. A finding that is a choice rather than a fault goes to the user with the options, and is
   recorded in the README under *put to the user*.

3. **Repeat.** Brief a fresh set of reviewers, never the same ones, and repeat until a pass finds
   the board sound.

**Done when** a whole pass comes back with no FAIL. Each UNVERIFIED cell must be either on the
*check when the parts arrive* list or put to the user.

### Theme A: is this the right design?

- Trace every part to a row in the requirements table, and flag any part that traces only to an
  agent's proposal.
- Test the README's behavioural claims against the schematic and pinout, not just its own
  arithmetic. "A swapped plug is harmless" was wrong on one board, because diagonal corners
  reverse.
- Spot-check five parts that touch a supply or cross a voltage domain against their datasheets
  at the worst case. Recompute the margin; don't copy it.
- Check every simulated stage covers the input's full range and both temperature corners, and
  that the README's figures match the simulated ones.
- Check the boot state, the failure-mode table and the wrong-plug table.
- Is there a simpler circuit that meets the same requirements?

### Theme B: holes, leads and physical fit

- Every plated hole against its lead's diagonal at datasheet maximum, less 0.08 mm, plus
  0.1 mm.
- Every hand-fitted body at datasheet maximum against its neighbours, the module outline, the
  mounting-hole bolt heads and the enclosure.
- Module pinouts and outlines, each confirmed against a second source.
- Connector orientation and latch direction.

### Theme C: copper

Measure from the Gerber copper layers, not from the code. The code says what was meant; the
Gerbers are what gets made.

- Every rule in [`LAYOUT.md`](LAYOUT.md), *Routing*, *Pours* and *Clearance as a test*:
  - chamfered bends;
  - vias by rule;
  - load copper, with its narrowest neck;
  - the 0.6 mm gap at every dangerous bridge;
  - every net-pair clearance below target.
- Every pour sliver, neck and island. Check that no ground region hangs on by a hairline or
  between two vias.
- Every keep-out on both layers, pours included: antennas, mounting holes, bolt heads.
- Sense and analogue runs against switching copper.

### Theme D: fabrication, assembly and sourcing

- Gerber zip contents against the order type. The paste aperture ratio.
- The board outline against the fab's price tier. Via sizes against the price tier.
- CPL rotation and polarity for every placed part, against the fab's own footprint.
- Silk rules, by rendering the silk layers.
- Every fitted designator traces to a cart line, and so does every mating part (plug housings,
  crimps, socket strips) on every board in the order. Each line is checked at live stock, MOQ
  and class, with the spares [`FAB.md`](FAB.md) asks for. Recount every quantity on the order
  page from the cart.

### Taste

A board can be correct and still not deliberate. Reviewers report placement or routing that
reads as accidental, but as taste, not as a FAIL.

## Stage 6: buyer review

Start one fresh agent across **every board in the order**. Give it the order page, each board's
BOM and README parts table, the project brief (including what the user already owns), and the
cart. Stage 5 asked whether each part survives. This review asks whether it is the right thing
to buy:

- **Every line.** Why is it here, and could a part already in the cart do its job?
- **Across boards.** Two parts doing the same job on different boards become one.
- **Spec against need.** Is each part sized for its real job? Prefer the cheapest part that meets
  the same worst case, and check it really does: logic-level gates, voltage, footprint, hole
  size.
- **Owned and consumables.** Nothing the user already owns goes in the cart. Ask the user
  before adding a consumable such as coating or washers.
- **On order day, live.** Re-check stock, MOQ, price and JLC class, and don't carry them over
  from the costing.

**Done when** each finding is settled and the user has the total and says go.

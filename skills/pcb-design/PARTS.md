# Stage 2: parts

Every part is checked against the **worst case** on its own datasheet: the highest and lowest
supply the project file names, its transients, both temperature corners, and the part's own
**datasheet maximum** for every dimension. Typical figures describe a part you might get; the
board has to work with the one you do get.

## Electrical

- **Every voltage-domain crossing.** A 5 V output into a 3.3 V pin, a 24 V sense line into an
  ADC: name each crossing and the part that makes it safe.
- **MOSFET gates.** "Logic-level" is often only specified at 4.5 V. At 3.3 V, either choose a
  part specified at your gate voltage, add a gate buffer, or argue it from the curves: shift the
  gate by the threshold's worst-case spread, check the cold shift, and confirm it can't run away
  thermally.
- **TVS and clamps.** Breakdown is not clamp. Check the clamp voltage at surge current against
  the absolute maximum of what it protects, and the standoff against the highest supply. When
  no part fits, write it down as a known limit of this revision.
- **Fault energy.** When the obvious protection part can't survive the fault (a TVS against a
  load dump), do the arithmetic: scale a sacrificial part's I²t as I²√t to the fuse's melting
  time, then fit it, decline it, or write "fails safe, accepted". Distrust a surge rating double
  that of identical packages.
- **Regulators.** Read the notes, not just the table: the input capacitor needed above some
  input voltage, the maximum load capacitance, "no hot-plug", the output capacitor's ESR window
  for stability. Pin the exact low-ESR part, give look-alike capacitors different footprints so
  they can't be swapped, and check ESR at the cold corner. An electrolytic whose ESR damps the
  plug-in ring stays an electrolytic.
- **Polyfuses.** Derate hold current at the hot corner (0.75 A at 20 °C can be 0.47 A at
  60 °C), and size against the lowest supply, where current is highest.
- **A capacitor can't stand in for a supply that is too small.** Compare hold-up time against
  inrush duration and the regulator's maximum capacitive load. If it doesn't fit, the load gets
  its own supply.
- **Safety capacitors.** Where a capacitor failing short would defeat a safety function (a
  watchdog's coupling capacitor passing DC), specify film, and say so in the ordering notes.
- **Boot and reset.** Write what every driven output does while the MCU boots, resets, sits out
  of its socket, or while a buffer is unpowered. Check pull-downs against the MCU's weak internal
  pull-ups (45 kΩ against 4.7 kΩ is 0.31 V, under 0.8 V). Keep strapping pins clear of anything
  that pulls them the wrong way, and keep pins that pulse at boot away from loads.
- **USB back-feed.** A socketed module's USB joins its 5 V and ground to the host. Diode-isolate
  the module's 5 V pin from the board rail, or state that USB stays unplugged with the supply on.
  Where USB ground can carry load return current, warn on the silk and in the firmware contract.

## Physical

- **Holes.** Size every plated hole for the lead's largest cross-section at datasheet maximum
  (the diagonal for a rectangular lead), assume the fab drills up to 0.08 mm small, and leave
  0.1 mm spare. KiCad's default TO-92, TO-220 and connector holes often fail this. Draw a maker's
  recommended hole slightly large (Ø1.40 drawn as 1.45) so the fab's undersize still lands inside
  the maker's tolerance. Keep a lead table citing each datasheet, held by a test.
- **Bodies.** Model every hand-fitted body (relays, TO-220s, sockets, disc capacitors, terminals,
  mated plugs, module headers) at its datasheet maximum. A stamped DIP socket is about 10.5 mm
  wide and up to 5.25 mm tall; a ceramic disc can be 4.2 × 3.8 × 3.8 mm. Nominal bodies
  overlapped on every board that used them.
- **Lead pitch.** An axial part's pad pitch is at least its body length at datasheet maximum,
  plus a bend allowance at each end (the lead diameter plus 0.5 mm). A 7.5 mm resistor body
  doesn't bend onto a 7.62 mm pitch. Put it in the lead table and test it.
- **Tolerances.** A lead's ± tolerance is part of its datasheet maximum. A hole test that takes
  the nominal tail, or exempts a hole as "industry standard", hides the fault it's there to
  catch.
- **Same name, different maker.** Parts sold under one name can put the body on opposite sides
  of the pins, and a cart edit can swap one maker for another unnoticed. Draw both outlines (one
  dashed) and keep pads clear of each, or lock the part number.
- **Modules.** Take geometry and pinout from at least two independent sources that agree (KiCad
  footprints of separate origin, a maker's drawing, a calipered board). Widely copied pinout
  drawings are sometimes the underside. Draw the outline from the dimension drawing, not centred
  on the pins, and name in the README any look-alike variant that won't fit.
- **Footprints.** `tsci search --jlcpcb --datasheets`, then `tsci import`, before drawing one.
  A footprint drawn from listing photos or a series sheet is a last resort, and goes on the
  README's *check when the parts arrive* list with the dimension to measure and what to do if
  it's off.

## Sourcing

- Read JLC class (basic, preferred, extended) and stock from JLC's own parts API and date the
  reading. "Preferred" parts can change class; an extended-part fee on the quote means one has.
- For any part that is short in stock, obsolete, or sold by one distributor, name a drop-in
  fallback with its code, read against the same worst case, and what it gives up.
- Between equivalent parts, prefer the maker with complete data and leads that fit the hole.
- Before swapping a cheap part that works for a "better" one, look for what counts against the
  swap (gate charge, PWM ceiling, price). Swap only when nothing does.

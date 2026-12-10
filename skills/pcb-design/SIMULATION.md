# Stage 3: simulation

Every input stage, divider, clamp, filter and gate drive gets a `checks/<stage>.circuit.tsx` with
`<analogsimulation>` and voltage probes, run headless through `tsci simulate` (ngspice) from
`bun test`. The kit's `simulate` module runs it and returns the probe traces.

Simulation earns its keep. On the first boards it caught a filter that didn't remove the PWM it
was meant to average, a drain ringing to 59 V against a 60 V MOSFET, a zener input that only
read high from 16 V instead of 10 V, and a divider-and-clamp that could not span a 12–24 V
system. Each had been argued sound on paper. **Write the README's claims after the simulation,
not before.**

## One set of values

Component values live in one `values.ts` that both the board and `checks/` import, so a value
changed on the board reaches the simulation. A check that types its own values is checking a
different circuit.

## Models

The default models are crude. The diode has no breakdown voltage, so a zener won't clamp, and
the MOSFET has no body diode or gate charge.

- Give zeners, TVSs and MOSFETs a vendor `.subckt` through `<spicemodel>`. Shared models live in
  the kit's `spice-models` module, and board-only ones live in `checks/models.ts`.
- Model a motor or relay coil as an inductor plus a resistor.
- With no vendor model, fit a generic one to the datasheet's limits, not its typical curve. With
  no datasheet figure (a PTC's trip time), bound it from the one point given.
- State what each model leaves out (a 10 pF junction, breakdown as a plain diode, a logic buffer
  modelled as its output), and draw no conclusion in that region. List every conclusion that
  rests on a guessed model under the README's *what still rests on a check*.

## Sweeps

- **Temperature.** Run the cold corner, 27 °C and the hot corner with ngspice `temp` wherever
  temperature matters, using vendor models.
- **Weak parts.** Add a low-gain or worst-tolerance part (a third of the model's gain for a
  transistor, the far end of a divider's tolerance).
- **The input's full range.** Assert the pin voltage across the whole range, the worst case
  included, rather than at one operating point.
- **Before choosing a part.** Sweep the parameter that sets the result. For an inductive
  turn-off the bulk capacitor's ESR set the peak, not its capacitance, so a 47 µF part already
  on the board did the job.

## Inductive turn-off

Include the supply feed's inductance (about 1 µH per metre of loop) and resistance, and the
bulk capacitor's ESR. Re-run at four times the ESR for a cold electrolytic. Then add a
bring-up step to scope the real feed.

## PWM through a filter

An RC filter only averages a PWM whose period is well inside its time constant: 0.1 ms does
not average 1 kHz. Simulate the chopped case. If the reading still ripples, the firmware
contract says to sample at 100 % duty or to average over whole periods.

## Out of reach

Arcing, EMI and noise coupling are beyond SPICE. Reason about them in the README and name the
bring-up check that will settle them.

**Done when** each stage's test asserts the pin voltage across the input's full range at both
temperature corners, every model that is a guess is named, and the README's claims match the
simulated figures.

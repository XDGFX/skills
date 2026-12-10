# The board README

Each board's README is its design record. A reviewer reads it to test the design, and the user
reads it to build and service the board. Use the sections that apply, in this order, and leave
out any that don't. Every claim in it either cites a source or a test, or sits under *what still
rests on a check*.

| Section | What it holds |
|---|---|
| **Requirements** | Function \| source (issue, note, decision) \| status. An agent's idea is *proposed* until the user chooses it. |
| **Loads and sensors** | Each one's real voltage and current (running, inrush, stall), from its own datasheet. |
| **Assumptions** | Figures assumed rather than known ("actuators assumed 24 V"), and the cheap provision that covers the other case. |
| **Parts** | Designator, part, maker code, supplier code, datasheet link, the worst case it faces, and the margin. Also the fallback part and the date stock was read. |
| **Values waiting on the installation** | Each unknown, where it lands (a through-hole value, a jumper, an empty footprint or firmware), and how to measure it. The one assumption that would void the board, and how it was checked. |
| **Boot state** | What each driven output does during boot, during reset, with the MCU unseated, and with a buffer unpowered. |
| **Failure modes** | Failure \| result. Mark each fault that silently disables a protection, and name the bring-up or service step that proves the protection. |
| **Wrong plug** | Every plug in every header that takes it, and what happens. Where harm can't be designed out, the marking that prevents it. |
| **Simulation** | Each check, what it asserts, the figures it found, and what its models leave out. |
| **Layout** | The channel plan in brief, the hottest load-copper neck, accepted near-misses with reasons, and false reports from the tools. |
| **What was checked, and how sure** | Fact \| source \| confidence \| checked against a part in hand? |
| **Check when the parts arrive** | Each medium-confidence dimension or pinout: what to measure, the expected value, and what to do if it's off. |
| **What the firmware must do** | The hardware's requirements of the firmware: fuses, brown-out level, self-tests, sequencing, sampling rules, offset zeroing. |
| **Put to the user** | Review findings that are choices, with the options and the decision. |
| **Fab and order** | Fab options, the order type, the costing (live or estimated), and the extended-part trade-off. |
| **Assembly** | Meter the bare board for named shorts first. Then fit the lowest parts first, solder sockets with the module in them, and note any special steps (lead bends, tab soldering). |
| **Bring-up** | Staged power-up, current-limited, starting with no MCU. Each stage has a test pad, an expected reading and what a wrong reading means. Watch for tests that pass falsely. Repeat the stability check hot. |

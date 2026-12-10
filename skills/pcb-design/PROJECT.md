# The project brief

The skill is the same for every board, but the world each board lives in isn't. The **project
brief** is one short file per repo that holds the facts this skill's stages check against. The
repo's `AGENTS.md` names where it is. Every stage reads it.

When a repo has no brief, write one with the user before stage 1, using the headings below. Ask
for each figure; never guess one.

```markdown
# PCB project brief

## Supplies
For each supply domain: nominal, highest (e.g. charging), lowest, and the transients a board
must survive (load dump, BMS disconnect, ISO 7637 pulses, hot-plug).

## Environment
Temperature corners for each mounting location (e.g. −10 to 85 °C in the cabin, −40 °C cold
end outside it). Vibration, moisture, and what the enclosure gives.

## Where requirements come from
The issue tracker, decision records or notes that a requirements row may cite.

## Suppliers
Fab and assembler, where power parts come from, where hobby modules come from, and the
currency for costing.

## Standing preferences
House connectors, finishing (enclosure, coating or none, glue), fasteners, and any standard
clearance stricter than the fab's.

## Already owned
Stock the cart must never duplicate (resistor kit, relays, wire), or where that list lives.

## Silk
Font, maker's mark and its script, back-of-board text, and part-ID scheme.

## Reference boards
Boards in this project to copy patterns from, and what each one shows best.
```

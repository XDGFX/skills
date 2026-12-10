# Silkscreen

Silk is part of stage 4, and the board is not ready to export until the silk check passes. The
kit carries the tools ([`KIT.md`](KIT.md)):

- `silk`: components for text, strokes, paths and knockout tabs;
- the house font;
- `silk-check`: line width and clearance;
- `silk-layout`: one name per part, nothing overlapping;
- `silk-back`: the back's text, word for word.

## What goes on it

The front carries only what someone needs with the board installed:

- pole and connector names;
- polarity marks: `K` by each cathode, the capacitor stripe, pin 1;
- which way round a socketed module goes, marked on its supply pins and its USB end;
- jumper and firmware pin settings;
- test pad names;
- any warning the README raises for service, such as USB ground carrying load current.

Build notes (fit, DNP, cut, option steps) go in the README. The back carries whatever maker's
mark the project file asks for, plus a part ID bumped on every re-spin, with a test that holds
the back's text verbatim.

## Rules (JLC)

- Every line is at least 0.15 mm wide, footprint outlines included. KiCad's stock outlines are
  0.12 mm and cross their neighbours on a 2.54 mm pitch, so drop them and redraw outlines on the
  footprint's pads. Where an outline meets another part's pad, break it 0.15 mm clear
  (`clipAround`).
- Keep silk 0.15 mm from pads and holes, and 0.3 mm from the edge. The silk check reads every
  primitive, rectangles and footprint outlines included. A footprint the board cannot fix is
  waived by designator with its reason (`checkSilk(json, { waive: { U3: "why" } })`); the report
  lists each waiver, and one naming a part with no silk fails.
- Text is 1.0 mm at minimum, and 1.2 mm prints cleanly. Strokes and counters are at least
  0.15 mm, and so is the rim of knocked-out text in a solid tab.
- Below about 1.7 mm, tscircuit's own text strokes too thin. Use the kit's font, which is
  outlined into filled polygons. tscircuit ignores `isFilled`, so the kit fills each glyph with
  0.15 mm strokes: true to the outline where the glyph is a stroke thick, and down the middle of
  any part thinner, which grows that part to 0.15 mm. Plex Mono's stems and bars are under
  0.15 mm below about 1.25 mm caps, so small text prints slightly bolder than the font, with
  rounded corners and stroke ends. The glyph renderer throws on a character the font lacks; it
  never skips one.
- `SilkFill` hatches art with the board's own stroke, so give it at least 0.15 mm.
- Hide tscircuit's designators with `silkscreenTextVisibility`, and drop stock footprint silk
  that the board redraws.
- Via drills bite silk even when tented. Keep vias off lettering with keep-outs, test it, and
  order tented vias anyway.

## Generated silk

Silk generated from pad positions reads the built circuit, so the order is build, generate,
build again. Seed any randomness so the output is deterministic, and regenerate after any move.

**Done when** the silk clearance, layout and back-text tests pass, and you have looked at both
silk layers rendered from the Gerber zip.

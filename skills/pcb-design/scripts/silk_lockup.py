"""A maker's lockup for the back of a board, for a board's own silk-art generator to place.

The head is a wordmark outlined from an SVG sheet (the `Maker`'s). Under it, three lines of IBM
Plex Mono 500 caps at one size, all on the wordmark's left edge, and an optional fourth naming
the Country the board's art depicts:

    VOYAGER · CRUISE INTERPOSER          the board's name line
    ADV 02 · FUSO CANTER 4×4             the maker's `vehicle`, or the board's shortening of it
    #265 r1 · XDGFX/HAILEY               the part ID and the maker's `source`
    EYRE HIGHWAY · NGADJU COUNTRY        `country`, if any

The lines are justified: each shorter line is tracked out to the longest's width, so the block has
straight left and right edges.

Where the board has no room for the stack, `row` sets the wordmark and the three lines side by
side instead, the lines' column starting a gap after the wordmark, and the wordmark centred on
the column, its ascender to descender on the first cap line to the last baseline; or `split` sets
the wordmark and the lines apart, each where the board has room.

Everything is in back-view millimetres: u left to right as read from the back, v up. The lines
come back as positions for SilkText; the wordmark as one filled shape.

Needs shapely and svgelements.
"""

from dataclasses import dataclass
from pathlib import Path

from shapely.affinity import scale, translate
from shapely.geometry import LinearRing, Polygon, box
from shapely.ops import unary_union

HALF_LINE = 0.075  # half JLC's minimum line
PLEX_ADVANCE = 600 / 698  # IBM Plex Mono's advance over its cap height, from silk_font.py's metrics


@dataclass(frozen=True)
class Maker:
    """Whose lockup it is. The wordmark is the last `glyphs` outlines (paths or rects) on the
    `lettermark` sheet; its baseline, x-height, ascender and descender are in sheet units, y down.
    `source` follows the part ID on the third line; `vehicle` is the second line by default."""

    lettermark: Path
    baseline: float
    x_height: float  # baseline to the flat top of a lower-case letter
    ascender: float
    descender: float
    source: str
    vehicle: str
    glyphs: int = 7


def text_width(text, cap):
    """The width of a line of Plex Mono at `cap` mm."""
    return len(text) * PLEX_ADVANCE * cap


def _rings(element, steps=12):
    """An svgelements Path or Rect as rings of points, in sheet units, y down."""
    from svgelements import Path as SvgPath

    path = element if isinstance(element, SvgPath) else SvgPath(element)
    rings = []
    for sub in path.as_subpaths():
        pts = []
        for seg in SvgPath(sub).segments():
            if type(seg).__name__ in ("Move", "Close"):
                continue
            pts += [seg.point(i / steps) for i in range(steps)]
        if len(pts) >= 3:
            rings.append([(p.x, p.y) for p in pts])
    return rings


def _glyph(rings):
    """One glyph's contours as a single solid, filled nonzero as the sheet fills them. The outlines
    overlap where strokes meet, and an even-odd fill leaves notches there; here every contour
    wound like the outline is unioned, and only the contours wound the other way, the counters,
    are cut out."""
    signed = [(Polygon(r).buffer(0), LinearRing(r).is_ccw) for r in rings]
    outer = max(signed, key=lambda s: s[0].area)[1]
    ink = unary_union([p for p, ccw in signed if ccw == outer])
    return ink.difference(unary_union([p for p, ccw in signed if ccw != outer]))


def _legal(shape):
    """Opened and closed by half JLC's minimum line, so nothing in it is finer than will print."""
    return shape.buffer(-HALF_LINE).buffer(HALF_LINE).buffer(HALF_LINE).buffer(-HALF_LINE)


def wordmark(maker, u0, baseline, x_height):
    """The maker's wordmark with its left edge at u0, sitting on `baseline`, x_height mm tall."""
    from svgelements import SVG, Path as SvgPath, Rect

    shapes = [e for e in SVG.parse(str(maker.lettermark)).elements() if isinstance(e, (SvgPath, Rect))][-maker.glyphs:]
    sheet = unary_union([_glyph(_rings(e)) for e in shapes])
    k = x_height / maker.x_height
    x0 = sheet.bounds[0]
    # Sheet y runs down from the top; flip it about the baseline.
    placed = scale(translate(sheet, -x0, -maker.baseline), k, -k, origin=(0, 0))
    return _legal(translate(placed, u0, baseline))


@dataclass
class Lockup:
    shapes: object  # the wordmark, filled
    lines: list  # (text, u, v, cap, tracking): each line's left end, baseline, and added letter gap
    footprint: object  # the wordmark's box and each line's, reserved ones included
    held: list  # the lines and any reserved line, as `lines`


def lockup(maker, name_line, part_id, u0, top, cap, arrangement="stack", head=None, country=None, reserve=None,
           vehicle=None, justify=True, row_centred=True):
    """The maker's lockup with its top-left at (u0, top). The wordmark's x-height is twice the
    lines' cap height; leading between lines is 0.7 of the cap height. `split` puts the wordmark
    apart, at `head` = (left edge, top, x-height), and the lines at (u0, top). In a `row`,
    `row_centred` false sets the wordmark's top level with the lines' instead of centring it on them.

    Every line is tracked out to the longest's width, unless `justify` is false: then each is set
    ragged-right at its natural width. `vehicle` is the second line, the maker's own unless given,
    shortened where a board has no room for the whole of it. `country` adds a fourth line
    acknowledging the Country the board's art depicts. `reserve` is a fourth line not yet set: its
    room is kept clear of pads and art, but nothing is drawn."""
    head_u, head_top, x_height = head if arrangement == "split" else (u0, top, 2 * cap)
    ascender = x_height * maker.ascender / maker.x_height
    descender = x_height * maker.descender / maker.x_height
    pitch = 1.7 * cap
    texts = [name_line, maker.vehicle if vehicle is None else vehicle, f"{part_id} · {maker.source}", *([country] if country else [])]
    if arrangement == "row" and row_centred:
        # The wordmark's ink, ascender to descender, centred on the lines' block, cap line to last baseline.
        block_centre = top - (cap + (len(texts) - 1) * pitch) / 2
        baseline = block_centre - (ascender - descender) / 2
    else:
        baseline = head_top - ascender
    word = wordmark(maker, head_u, baseline, x_height)
    if arrangement == "stack":
        lu, first = u0, baseline - descender - 0.6 * cap - cap
    elif arrangement == "split":
        lu, first = u0, top - cap
    else:
        lu, first = word.bounds[2] + 1.6 * cap, top - cap
    held_texts = [*texts, *([reserve] if reserve else [])]
    width = max(text_width(t, cap) for t in held_texts)
    held = [(t, lu, first - i * pitch, cap, tracking(t, cap, width) if justify else 0) for i, t in enumerate(held_texts)]
    lines = held[: len(texts)]
    footprint = unary_union([box(*word.bounds), *(box(u, v, u + width, v + c) for _, u, v, c, _ in held)])
    return Lockup(word, lines, footprint, held)


def tracking(text, cap, width):
    """The gap to add between each pair of letters to set `text` at `width`."""
    return round((width - text_width(text, cap)) / (len(text) - 1), 4) if len(text) > 1 else 0


def keep_clear(lk, margin):
    """The patch round a lockup that art stays out of: a rectangle round the wordmark and one round
    the lines, reserved ones included, so no stub of art is left where a short line ends."""
    lines = unary_union([box(u, v, u + text_width(t, c) + (len(t) - 1) * k, v + c) for t, u, v, c, k in lk.held])
    return unary_union([box(*lk.shapes.bounds), box(*lines.bounds)]).buffer(margin, join_style=2)

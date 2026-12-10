"""JLCPCB assembly files from a tscircuit board's circuit JSON.

Writes <stem>-bom.csv and <stem>-cpl.csv beside the JSON. A part goes to JLC when it carries a
`jlcpcb` supplier part number and isn't do-not-place; everything else is listed in
<stem>-hand-solder.csv for whoever builds it. Rotations follow tscircuit's footprint, so check
them in JLC's placement preview before paying.

    python3 scripts/jlc_assembly.py path/to/board.circuit.json
"""

import csv
import json
import sys
from collections import defaultdict
from pathlib import Path


def value(src: dict) -> str:
    for key in ("display_resistance", "display_capacitance", "manufacturer_part_number", "color"):
        if src.get(key) and "NaN" not in str(src[key]):
            return str(src[key])
    return src["ftype"].removeprefix("simple_")


def main(path: Path) -> None:
    items = json.loads(path.read_text())
    sources = {x["source_component_id"]: x for x in items if x["type"] == "source_component"}
    placed = {x["source_component_id"]: x for x in items if x["type"] == "pcb_component"}

    bom: dict[tuple[str, str], list[str]] = defaultdict(list)
    cpl, hand = [], []
    for sid, src in sorted(sources.items(), key=lambda kv: kv[1]["name"]):
        pcb = placed.get(sid)
        if pcb is None:
            continue
        lcsc = (src.get("supplier_part_numbers") or {}).get("jlcpcb") or []
        if pcb.get("do_not_place") or src["ftype"] == "simple_test_point":
            continue
        if not lcsc:
            hand.append([src["name"], value(src)])
            continue
        at = pcb.get("footprint_origin") or pcb["center"]
        bom[(value(src), lcsc[0])].append(src["name"])
        cpl.append([src["name"], f"{at['x']:.3f}mm", f"{at['y']:.3f}mm",
                    "Top" if pcb["layer"] == "top" else "Bottom", f"{pcb.get('rotation', 0) % 360:g}"])

    stem = path.name.removesuffix(".circuit.json")
    out = path.parent
    with open(out / f"{stem}-bom.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Comment", "Designator", "Footprint", "LCSC Part #"])
        for (val, part), refs in sorted(bom.items(), key=lambda kv: kv[0][1]):
            w.writerow([val, ",".join(refs), "", part])
    with open(out / f"{stem}-cpl.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Designator", "Mid X", "Mid Y", "Layer", "Rotation"])
        w.writerows(cpl)
    with open(out / f"{stem}-hand-solder.csv", "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["Designator", "Value"])
        w.writerows(hand)
    print(f"{stem}: {len(cpl)} placed parts in {len(bom)} BOM lines, {len(hand)} to hand-solder")


if __name__ == "__main__":
    main(Path(sys.argv[1]))

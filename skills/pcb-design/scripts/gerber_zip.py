"""Finish tscircuit's gerber zip for JLCPCB, in place.

    python3 scripts/gerber_zip.py fab/board-gerbers.zip [--open-paste]

- Drops the files JLC has no use for: the fab layer and tscircuit's own BOM and pick-and-place.
- With --open-paste, opens the paste apertures from tscircuit's 70 % of each pad side to 90 %.
  JLC cuts the stencil from the paste layer as supplied, and 70 % each way is half the pad's area.
- Writes every entry with a fixed date, so the same board gives the same zip.
"""

import argparse
import re
import zipfile
from pathlib import Path

DROP = {"F_Fab.gbr", "bom.csv", "pick_and_place.csv"}
FROM, TO = 0.7, 0.9
APERTURE = re.compile(r"^%ADD(\d+)R,([\d.]+)X([\d.]+)\*%$")


def open_paste(text: str) -> tuple[str, int]:
    """Scale every rectangular aperture the layer actually flashes."""
    used = set(re.findall(r"^D(\d+)\*$", text, flags=re.M))
    lines, scaled = [], set()
    for line in text.splitlines():
        m = APERTURE.match(line)
        if m and m.group(1) in used:
            w, h = (float(m.group(i)) * TO / FROM for i in (2, 3))
            line = f"%ADD{m.group(1)}R,{w:.6f}X{h:.6f}*%"
            scaled.add(m.group(1))
        lines.append(line)
    if used - scaled:
        raise SystemExit(f"paste layer flashes apertures that aren't rectangles: D{', D'.join(sorted(used - scaled))}")
    return "\n".join(lines) + "\n", len(scaled)


def main(path: Path, paste: bool) -> None:
    with zipfile.ZipFile(path) as z:
        files = {i.filename: z.read(i.filename) for i in z.infolist() if i.filename not in DROP}
    count = 0
    if paste:
        for name in ("F_Paste.gbr", "B_Paste.gbr"):
            files[name], n = (lambda r: (r[0].encode(), r[1]))(open_paste(files[name].decode()))
            count += n
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as z:
        for name, data in files.items():
            # A fixed date, so the same board gives the same zip.
            z.writestr(zipfile.ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0)), data, zipfile.ZIP_DEFLATED)
    opened = f", {count} paste apertures opened to {TO:.0%} of the pad side" if paste else ""
    print(f"{path.name}: {len(files)} files{opened}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("zip", type=Path)
    ap.add_argument("--open-paste", action="store_true", help="open the paste apertures from 70 %% to 90 %% of the pad side")
    args = ap.parse_args()
    main(args.zip, args.open_paste)

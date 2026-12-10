"""Geometry shared by the silkscreen generators."""

from shapely.geometry import Polygon
from shapely.geometry.polygon import orient


def keyhole(poly: Polygon) -> list[tuple[float, float]]:
    """One ring that draws `poly`, each hole joined to the outline by a zero-width cut."""
    ring = list(orient(poly, 1.0).exterior.coords)[:-1]
    for hole in poly.interiors:
        h = list(hole.coords)[:-1]
        # Bridge between the closest pair of vertices.
        i, j = min(
            ((i, j) for i in range(len(ring)) for j in range(len(h))),
            key=lambda ij: (ring[ij[0]][0] - h[ij[1]][0]) ** 2 + (ring[ij[0]][1] - h[ij[1]][1]) ** 2,
        )
        ring = ring[: i + 1] + h[j:] + h[: j + 1] + ring[i:]
    return ring

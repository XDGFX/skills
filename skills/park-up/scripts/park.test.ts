import { expect, test } from "bun:test";
import { area, inside, metres, toAreas, trusted } from "./park.ts";

const at = (lat: number, lon: number) => ({ lat, lon });
// A square about 1.1 km a side, split into two lines in opposite directions, with a hole in the middle.
const square = area([
  [at(0, 0), at(0, 0.01), at(0.01, 0.01)],
  [at(0, 0), at(0.01, 0), at(0.01, 0.01)],
  [at(0.004, 0.004), at(0.004, 0.006), at(0.006, 0.006), at(0.006, 0.004), at(0.004, 0.004)],
]);

test("inside works on split outlines and respects holes", () => {
  expect(inside(at(0.002, 0.002), square)).toBe(true);
  expect(inside(at(0.005, 0.005), square)).toBe(false);
  expect(inside(at(0.02, 0.005), square)).toBe(false);
});

test("distance to areas is 0 inside, metres outside, and capped", () => {
  expect(toAreas(at(0.002, 0.002), [square], 500)).toBe(0);
  expect(toAreas(at(0.005, 0.011), [square], 500)).toBeCloseTo(111, 0);
  expect(toAreas(at(0.005, 0.1), [square], 500)).toBe(500);
});

test("a degree of longitude shrinks with latitude", () => {
  expect(metres(at(-60, 150), at(-60, 151))).toBeCloseTo(55_660, -1);
});

test("a well-reviewed 4.5 beats a lone 5, and no reviews sits in the middle", () => {
  expect(trusted(4.5, 30)).toBeGreaterThan(trusted(5, 1));
  expect(trusted(undefined, 0)).toBe(3);
  expect(trusted(1, 5)).toBeLessThan(3);
});

// Runs a check through `tsci simulate` (ngspice, headless) and reads back its probes.

import { readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"

/** Each probe's voltage, sample for sample with `time`, keyed by probe name in lower case. */
export type Trace = { time: number[] } & Record<string, number[]>

/**
 * Simulates `checks/<check>` in the board at `board`, by default the working directory, with the
 * board's own pinned tsci.
 */
export function simulate(check: string, board = process.cwd()): Trace {
  // Into a file, not a pipe: tsci exits before a pipe drains, which cuts a long table short.
  const file = `${tmpdir()}/sim-${process.pid}-${check}.txt`
  const run = Bun.spawnSync([`${board}/node_modules/.bin/tsci`, "simulate", `checks/${check}`], {
    cwd: board,
    stdout: Bun.file(file),
    stderr: "pipe",
  })
  const out = readFileSync(file, "utf8")
  rmSync(file, { force: true })
  if (run.exitCode !== 0) throw new Error(`tsci simulate ${check} failed:\n${out}\n${run.stderr}`)
  if (!/^End of simulation|^No\. of Data Rows/m.test(out)) throw new Error(`tsci simulate ${check} printed no run:\n${out}`)
  return parseTable(out)
}

/** ngspice's printed table, which it splits into blocks of columns, each led by `Index time`. */
export function parseTable(out: string): Trace {
  const columns: Record<string, number[]> = {}
  let header: string[] | null = null
  for (const line of out.split("\n")) {
    const cells = line.trim().split(/\s+/)
    if (cells[0] === "Index") {
      header = cells
      for (const name of header.slice(1)) columns[name] ??= []
    } else if (header && /^\d+$/.test(cells[0]) && cells.length === header.length) {
      const row = Number(cells[0])
      header.slice(1).forEach((name, i) => (columns[name][row] = Number(cells[i + 1])))
    }
  }
  const trace: Record<string, number[]> = {}
  for (const [name, values] of Object.entries(columns)) {
    trace[name.replace(/^v\((.*)\)$/, "$1")] = values
  }
  if (!trace.time?.length) throw new Error(`no table in tsci simulate's output:\n${out}`)
  const rows = Number(out.match(/No\. of Data Rows : (\d+)/)?.[1])
  if (rows && trace.time.length !== rows) throw new Error(`read ${trace.time.length} of ${rows} rows`)
  return trace as Trace
}

/** The samples of `probe` taken between `from` and `to` seconds. */
export function samples(t: Trace, probe: string, from: number, to = Infinity): number[] {
  const v = t[probe]
  if (!v) throw new Error(`no probe ${probe}; have ${Object.keys(t).join(", ")}`)
  return t.time.flatMap((s, i) => (s >= from && s <= to ? [v[i]] : []))
}

/** The sample of `probe` nearest `at` seconds. */
export function at(t: Trace, probe: string, s: number): number {
  const v = t[probe]
  if (!v) throw new Error(`no probe ${probe}; have ${Object.keys(t).join(", ")}`)
  let best = 0
  t.time.forEach((x, i) => (Math.abs(x - s) < Math.abs(t.time[best] - s) ? (best = i) : 0))
  return v[best]
}

/** "10k", "330nF", "20m" and the like, in base units. */
export function si(value: string): number {
  const m = value.trim().match(/^([\d.]+)\s*([a-zA-Zµ]*)$/)
  if (!m) throw new Error(`can't read ${value}`)
  const prefix = m[2].replace(/(F|H|Ω|ohm|V|A)$/i, "")
  const scale: Record<string, number> = { "": 1, p: 1e-12, n: 1e-9, u: 1e-6, µ: 1e-6, m: 1e-3, k: 1e3, M: 1e6 }
  if (!(prefix in scale)) throw new Error(`can't read ${value}`)
  return Number(m[1]) * scale[prefix]
}

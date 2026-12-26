<h1><img src="assets/header.svg" alt="Claude Skills — xdgfx" width="100%"></h1>

A collection of Claude Code skills.

| Skill | What it's for |
| --- | --- |
| [`tracker-sweep`](#tracker-sweep) | Audit a GitHub issue tracker and apply the approved fixes |
| [`ticket-workflow`](#ticket-workflow) | Claim, build, merge and close a GitHub Issues ticket |
| [`notion-sessions`](#notion-sessions) | Read and write a Notion work journal of session notes |
| [`pcb-design`](#pcb-design) | Design, review and order a PCB in tscircuit |
| [`fusion-modelling`](#fusion-modelling) | Build Autodesk Fusion models that can be edited by hand |
| [`park-up`](#park-up) | Find somewhere to park a van overnight in Australia |
| [`fusion-gate`](#fusion-gate-plugin) (plugin) | Let several agents share one Fusion |

**Personal finance**: three skills that together stand in for a planner and a tax agent.

| Skill | When |
| --- | --- |
| [`finance-fact-find`](#personal-finance) | Once at the start, every three years, and after a life event: goals, risk, protection and estate |
| [`finance-review`](#personal-finance) | Yearly after the tax year ends, a lighter half-year check, and after a life event |
| [`finance-tax-return`](#personal-finance) | Each tax return, one jurisdiction and year at a time |

[Forks](#forks) of `implement`, `improve-codebase-architecture` and `setup-matt-pocock-skills`
from mattpocock/skills are also carried here.

## Install (Claude Code)

```
/plugin marketplace add xdgfx/skills
/plugin install xdgfx-skills@xdgfx
```

`xdgfx-skills` bundles all nine skills. `fusion-gate` is a separate plugin (see below). Neither
the plugin nor `npx skills` installs the forks.

## Install (npx skills)

Pick from every skill in the repo:

```bash
npx skills add xdgfx/skills
```

Or install one by name:

```bash
npx skills add xdgfx/skills@tracker-sweep
npx skills add xdgfx/skills@ticket-workflow
npx skills add xdgfx/skills@notion-sessions
npx skills add xdgfx/skills@pcb-design
npx skills add xdgfx/skills@fusion-modelling
npx skills add xdgfx/skills@park-up
npx skills add xdgfx/skills@finance-fact-find
npx skills add xdgfx/skills@finance-review
npx skills add xdgfx/skills@finance-tax-return
```

## Skills

### fusion-modelling

Rules for building Autodesk Fusion models the way a disciplined person would, so the result can be
opened, read and changed by hand: the origin on a functional datum, native sketch tools, a few
dimensions between the things they relate, named parameters only for shared or measured values,
holes and repeats as features, assemblies held by the joints the real thing has, and fasteners
from Fusion's library instead of modelled. Carries the Fusion API call behind each tool, and a blind
review in which a second agent reads the finished model without knowing what the part is.

### pcb-design

Design, review and order a PCB in tscircuit in six stages, each ending on a check you can see:
requirements traced to what was asked for, parts checked at their datasheet worst case,
headless SPICE checks at both temperature corners, hand-routed layout with fit and silk held in
tests, fresh-agent design reviews, and a buyer review of the cart. It sits on top of the
`tscircuit` skill and overrides it on autorouting, DRC and fab export. Each repo keeps a short
project brief (supplies, temperatures, suppliers, house rules) that the stages check against.

It also carries the shared board helpers as the only copy: chamfered routing, fit and silk
checks, a stroke font, the simulation runner, and Gerber and assembly post-processing. Boards
depend on them through this repo:

```json
"@xdgfx/pcb-kit": "github:XDGFX/skills#<sha>"
```

### park-up

A co-driver for finding somewhere to park a van overnight, anywhere in Australia. It takes tonight's
brief on top of your standing preferences, searches live (park4night, OpenStreetMap, the forecast, council rules,
recent reviews), looks at aerial images of the few places worth it, and brings back two or three that
would fail for different reasons, one of them a safe fallback. Then it works through them with you, and
remembers how the night went. Preferences and places stay in `~/.claude/park-up/`. Needs `bun`, or
`node` 23.6 or later. No keys. Always check the signs on arrival.

### fusion-gate (plugin)

Lets several agents share one Fusion. A hook on every `mcp__fusion360__*` call asks a small lock
service for a turn. The service lets one call at a time through. It lends Fusion to one session at
a time, or to several that declared different documents. Before each call from a sharing session it
makes one of that session's documents active and reads it back, and refuses the call if it can't, so
no agent's call runs in another's document. If the gate can't check a call, it refuses the call
rather than let it through. It keeps a queue that puts short reads first, notices when Fusion has
crashed (and alerts you if an agent needed it), and pauses agents while you use Fusion, resuming
once you stop. The hook starts the service when it's first needed, and your MCP config is left
alone.

```
/plugin install fusion-gate@xdgfx
```

Needs `uv`: the hooks run under it, and a Fusion call is refused if they can't. Each subagent
holds Fusion apart from its parent and siblings. Then `python3 <plugin>/fusion_gate.py
status|pause|resume`, `release --stale` to free a crashed session's lease, or ask any agent to
pause Fusion for you.

While agents share Fusion, the gate refuses any script that names another agent's document, and
any script that isn't read-only and uses `app.documents` (apart from `documents.add`). Before and after
each of their write calls it reads every held document's saved state, timeline, parameter and
occurrence counts. If another agent's document changed during the call, the gate notifies you,
tells the document's owner to check it before saving, and refuses the calling agent's write calls
until it releases. A document an agent creates or opens is its own for the lease, and nobody
else's afterwards.

What it can't catch:

- The scan reads the script and files it runs through `exec(open('/path.py').read())`. It doesn't
  read imported modules, so a helper like `hailey_part.py` that opens or saves documents isn't
  seen. Code assembled at run time, such as `getattr(app, 'docu' + 'ments')`, isn't seen either.
- The tripwire detects a change; it doesn't prevent one. A call that changes and saves another
  agent's document is caught only afterwards, and the saved version stays in the document's
  history. It doesn't block the owner, and it forgets everything when the gate restarts.
- A document only counts as changed if it was read before the call, so one that an agent was
  granted mid-call, or that wasn't open, isn't compared.
- Once an agent releases, its documents, including any it created, are nobody's. Unsaved work
  then has only `protect` to keep other agents off it.
- A change that leaves the save flag, timeline, parameter count and occurrence count all as they
  were goes unnoticed, for example a parameter's value edited in a document that was already
  unsaved.
- Two open documents with one name, such as two unsaved "Untitled", can't be told apart. Calls that
  would need to choose between them are refused.
- With no `-d`, an agent holds all of Fusion and the only checks are on protected documents: it
  can't save or close one, but it can still change one in memory.
- The hook must answer within Claude Code's 90 s hook limit, or Claude Code runs the call anyway.
  The gate gives up at 85 s, so a very slow Python start-up could still let a call through.
- A call during which you touch Fusion isn't blamed on the agent. Changes to other agents'
  documents are still flagged.
- Calls that skip the hook, such as from a session that started before the plugin was updated,
  aren't gated at all.

### tracker-sweep

Audit a GitHub issue tracker for staleness, wrong or missing blockers, duplicates, conflicting
tickets, orphaned epic children and ordering mistakes — then propose fixes and apply only the
approved ones. Every write is re-validated against the live tracker first, and the whole plan is
refused if any single action has gone stale. Designed to be re-run every few days on a large
tracker: the second sweep only deep-reads what moved. Trigger: `/tracker-sweep`.

### ticket-workflow

Carry a GitHub Issues ticket from claim to merge when several agents share one GitHub account: the
assignee is the lock and a claim comment breaks ties, one worktree branch per ticket, draft PRs,
merge and clean-up, and closing on delivery, including into integration branches. Sits on top of
the `docs/agents/issue-tracker.md` that mattpocock/skills' `setup-matt-pocock-skills` writes.

### notion-sessions

Read and write a Notion work journal: a Sessions database of dated work notes, and project pages
under a Projects parent. Recalls earlier sessions without asking, but asks before logging anything
it wasn't told to. Notes get a fixed shape (outcome, decisions, open questions, next), and
decisions can be logged against a project page. Triggers: `/notion-sessions`, `/log-session`.

It is tied to one workspace: `references/workspace-map.md` holds the database ID, schema, the
closed tag and project vocabularies, and an index of known pages. Fork it and rewrite that map
to use it with your own Notion. The skill keeps the map current as pages and tags turn up.

### Personal finance

`finance-fact-find`, `finance-review` and `finance-tax-return` run your own finances the way a
paid planner and tax agent would, from a private repo of evidence and workings. All three are
user-invoked (`/finance-…`) and hold no personal or country-specific facts. They read the
project's `AGENTS.md` for the **planning contract**: where the profile, decisions, evidence,
tax-year workings and jurisdiction research live, and any standing rules.

- **`finance-fact-find`**: the onboarding interview, a few questions at a time. Covers life
  plans, cash flow from real statements, goals (amount, date, priority), risk, protection and
  estate. Risk is measured three ways, following FCA FG11/05: willingness through a ten-question
  questionnaire, capacity for loss from the numbers, and past behaviour. The result is a risk
  level, a target allocation and a crash rule.
- **`finance-review`**: the annual meeting. A check-in, valuations with a fetch list, net worth
  and allocation drift, tax, costs, goals, protection and estate. It ends in if-then rules and
  actions the person decides, after a fresh subagent has red-teamed the draft.
- **`finance-tax-return`**: one return, prepared as a careful agent would. An evidence checklist,
  a sourced label-by-label workpaper, a position with confidence for each judgement call, a
  red-team check, and an entry sheet for self-lodging.

### Moved: wireviz and pipeviz

Both were replaced by one `ferrule` skill, which lives with the renderer in
[XDGFX/ferrule](https://github.com/XDGFX/ferrule) (`skills/ferrule`): `npx skills add xdgfx/ferrule@ferrule`.

## Forks

`forks/` holds third-party skills carried with local changes, each with its upstream licence and
an `UPSTREAM` file naming the commit it is based on. `forks/upstream-sync.sh check [fork]` lists
upstream commits not yet taken in; `merge <fork>` three-way merges them. Forks are not part of
the plugin.

- `implement` from [mattpocock/skills](https://github.com/mattpocock/skills) (MIT): claims the
  ticket through `ticket-workflow`, works in the ticket's own worktree, finishes on a single PR,
  and runs the real app to watch the change work before review.
- `improve-codebase-architecture` from [mattpocock/skills](https://github.com/mattpocock/skills)
  (MIT): the report is built from a filled template with dark mode and before/after cards.
- `setup-matt-pocock-skills` from [mattpocock/skills](https://github.com/mattpocock/skills) (MIT):
  seeds a `## Gates` section and a `parked` label, and points the tracker doc at `ticket-workflow`.

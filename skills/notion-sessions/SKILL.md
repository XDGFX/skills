---
name: notion-sessions
description: "Read and write the user's Notion work journal: the Sessions database and project pages. Use when the user names Notion; asks what an earlier session decided or covered; asks to log or write up this session; or asks to record a project decision. Also when substantial work ends with a decision worth logging (ask before writing). All Notion calls go through this skill. Triggers: /notion-sessions, /log-session."
---

# notion-sessions

The user's Notion workspace is the durable memory across coding sessions: project pages under a Projects parent, and a **Sessions database** of dated work notes that later sessions read back as reference material.

**First step, always:** read `references/workspace-map.md`. It contains the Sessions database ID and schema, the closed Tags/Project vocabularies, and an index of canonical pages.

**Reads are free; writes are not.** Recalling prior work needs no permission — fetch and answer. But when this skill was invoked off your own judgement rather than an explicit request to write (a session that has just concluded, a decision that looks worth recording), say what you propose to log and where, and get a yes before creating or appending anything. A session note the user did not ask for is noise in their journal.

## Recalling prior work

The user usually describes pages from memory ("the session where we compared with an existing business game") rather than linking them.

1. Check the canonical pages index in the workspace map first. If the description matches an indexed page, fetch it directly by ID — skip searching.
2. Otherwise `notion-search`. If the first query misses, reformulate once with different key nouns before widening.
3. When several similarly-titled versions surface (v1 / v2 / Final), prefer the one marked Final or most recent, and tell the user which one you used.
4. If a search-resolved page was not in the index, record it in the candidates ledger (see Self-maintenance).

## Writing a session note (/log-session)

**When to log:** sessions that produced a deliverable, analysis, design, or decision get a note. Pure lookups, quick fixes, and read-only investigations do not. Mid-session checkpoint notes (e.g. a plan document written before a long build) are fine and count as that session's note unless substantial further outcomes accrue, in which case write a closing note too.

**Procedure:**
1. Take the schema and vocabularies from the workspace map (if a write fails validation, see Self-maintenance).
2. Create the page in the Sessions data source with:
   - **Title** — informative and searchable, typically `Topic — subtitle` with an em-dash (e.g. "Competitor Analysis — GoVenture CEO vs strat.bz").
   - **Icon** — a topically apt emoji.
   - **Project** — one of the closed slugs in the map. `general` is the catch-all for non-project work.
   - **Date** (today), **Status** and **Tags** (1–2) — per the map. If no tag fits, pick the nearest and tell the user it was approximate (see Self-maintenance).

**Body structure** — use the sections that apply, omit empty ones:

```markdown
> Scope this session: [one-line framing of what was attempted]

## Outcome
[what was achieved; tables welcome for results/comparisons]

## Decisions taken
[what + why, one bullet each]

## Open questions
## Next
[concrete next steps]

Repo: [repo-name], commits [hashes]   ← include when working in a git repo
```

## Logging decisions to project pages

When a significant design or technical decision is made, append it to the **project page itself** (not just the session note), under its `# Decisions` section (create the section at the bottom if absent):

```markdown
### [Decision title] — YYYY-MM-DD
**Decision:** [what was decided]
**Reason:** [why]
```

Do both: the session note carries the narrative, the project page carries the durable record.

## Self-maintenance (keeping the map current)

The workspace map is useful only while it matches reality, so the skill maintains itself via `references/candidates.md`:

- **Unindexed page resolved by search** → append/increment a line in the ledger (title, ID, project, hit count, date). At **2 hits**, ask the user once: "Second session that's needed *X* — add it to the skill's workspace map?" On yes, move it into the map's canonical index; on no, mark it `declined` and never re-ask.
- **New project slug or database property change** (e.g. a Tags validation failure, a Project option that's appeared or vanished) → prompt immediately, same pattern. A validation failure means the map is stale: fetch the schema once, complete the write, then propose the map update.
- Keep ledger entries one line each; prune `added`/`declined` rows on sight if the ledger exceeds ~20 lines.
- Raise a maintenance prompt only after the user's task is finished, and at most once per session.

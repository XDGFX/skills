---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Run `~/git/skills/forks/upstream-sync.sh check implement`; if it lists commits, ask whether to merge first.

Implement the work described by the user in the spec or tickets.

If the user passes a ticket reference, fetch it (and its spec, if any) from the issue tracker and state its title before starting. If the reference is ambiguous, ask.

For a ticket, follow `ticket-workflow` from claim to ready PR; work only in its worktree.

Call the Skill tool with "tdd" where possible, at pre-agreed seams.

Run typechecking regularly, single test files regularly, and the full test suite once at the end.

Then see it working: run the real app (the repo's run skill, else `run`) and drive every path a
user or operator takes through the change, end to end, as they would. Let timed and scheduled
behaviour actually fire on the running server. Done when you have watched each path work, or
named the one you couldn't drive and why. Green tests are not this step.

Once done, commit your work to the current branch.

Then call the Skill tool with "code-review" to review all commits made in this session. Commit any fixes on top.
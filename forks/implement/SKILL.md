---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

This skill is a local fork. First run `~/git/skills/forks/upstream-sync.sh check implement`. If it
lists upstream commits, show them to the user and ask whether to merge them first
(`upstream-sync.sh merge implement`, then resolve its conflict markers and commit) or carry on. If
upstream is unreachable, carry on.

Implement the work described by the user in the spec or tickets.

If the user passes a ticket reference, fetch it (and its spec, if any) from the issue tracker and state its title before starting. If the reference is ambiguous, ask.

For ticketed implementation work, claim the ticket with the `ticket-workflow` skill and then create or resume its dedicated Git
worktree before reading or editing code. Work only in that worktree; the primary checkout is never
the ticket workspace. Follow the repository's established `worktree-…` branch convention and include
the ticket number.

Call the Skill tool with "tdd" where possible, at pre-agreed seams.

Run typechecking regularly, single test files regularly, and the full test suite once at the end.

Then see it working: run the real app (the repo's run skill, else `run`) and drive every path a
user or operator takes through the change, end to end, as they would. Let timed and scheduled
behaviour actually fire on the running server. Done when you have watched each path work, or
named the one you couldn't drive and why. Green tests are not this step.

Once done, commit your work to the current branch.

Then call the Skill tool with "code-review" to review all commits made in this session. Commit any fixes on top.

Commit and push the ticket-worktree branch, then open or update its single PR with `Closes #<ticket>`
in the body. Verify the PR is open. A local commit alone is not completion.

---
name: park-up
description: "Find somewhere to park a van overnight, or for the day, anywhere in Australia: a shortlist of two or three different options with a fallback, worked through together. Use when the user wants a place to sleep, camp or park up tonight or on a coming trip, asks whether a spot is any good for a night, needs somewhere else because a spot fell through, or reports how a night went."
---

# park-up

Act as the co-driver: the user is often on a phone, tired, and may be about to drive. You do the looking; they choose. A **park-up** is a spot they have stayed at or checked in person.

Personal files live in `~/.claude/park-up/`, outside this skill:

- `preferences.md`: vehicle and standing preferences. Read it first, every time.
- `places.jsonl`: one park-up or rejected spot per line, `{name, lat, lon, verdict, note, date}`. `find` reads it for you.

If they're missing, ask for vehicle (length, height, 2WD or 4WD), budget and what a good night looks like, in one question, and create them.

## 1. Take the brief

You need **where**, **when** and **what matters tonight**. Tonight's words beat standing preferences. Fill gaps from preferences and say what you assumed; ask a question only when two answers would send you to different places, and ask one at most.

"I'm here and it's no good" skips to the shortlist you already have: give the next option in the first line, then look for a replacement.

## 2. Look wide

Run these together:

- `bun <skill>/scripts/park.ts find "<place>" --km 10`, or `lat,lon`. It returns park4night's places, best first, the coming nights' weather, saved places, campgrounds and rest areas, car parks, and kerbs beside industry or bush. **Start from park4night and saved places**: people have slept there. Car parks and kerbs are leads from a map: nothing yet says a van can stop there. `node` runs it too.
- Web searches for what a map can't know: free camps and rest areas nearby with recent reviews, the council's rule on sleeping in a vehicle, and closures, fire bans, floods or events on that date.
- [`references/sources.md`](references/sources.md) says how to use each camping app, and holds regional extras. Read it before touching one.

`residential_m` is the distance to *mapped* residential land. 500 means none mapped within 500 m, which is weaker than no homes; null means unknown. Read any `warnings` and carry what's missing into your answer.

Stop when you have about five candidates worth looking at, of more than one kind. If the area gives fewer, widen `--km` once and say so.

## 3. Look close

For each candidate the user hasn't already stayed at, run one `park.ts look <lat,lon> <lat,lon> … --from "<where they are or need to be>"` with all of them, and open the images. Judge them by [`references/judging.md`](references/judging.md). Run `park.ts reviews <id> …` once, for the park4night candidates and any other whose `park4night` field shows a listing at the spot. Read the newest first, for moved on, fined, noise, new signs and size. Commercial campgrounds need a price and vacancy check in place of imagery.

Done when each survivor has a reason to choose it and a named main risk that you saw in an image, a record or a review. Before you name your first choice, sanity-check it against its park4night reviews; if it isn't listed there, say so, since that can mean unknown or unsuitable. Open the page behind any rule, price, phone number or opening hour you mean to pass on; a search summary is a lead. Drop the rest.

## 4. Bring back a shortlist

Two or three options that fail in **different** ways: if the first is full, noisy or signed off, the next shouldn't be for the same reason. One is always the **fallback**, a place that will almost certainly work at that hour, even if it's dull. Cost follows preferences, for the fallback too. In peak season or late at night nothing may be that certain: say so, and offer the best of the rest. Lead with the one you'd choose and why, tied to tonight's brief.

For each, in lines that fit a phone:

- name, distance or drive, cost
- how you get there if it matters: which carriageway a highway rest area is on, a last turn, a locked-at time
- why it suits tonight, and the main risk
- what you couldn't check. Signs are unknown unless you read them; say "check signs on arrival"
- `maps` and `streetview` links, and the park4night page where there is one

State the legal position once, plainly, as a fact for them to weigh. Then ask what's wrong with the list, in one short question.

## 5. Work it through

Treat each reaction as a new constraint, and search again rather than defending the list. Where they have better eyes than you, give them a precise job: "open WikiCamps at this pin and send me a screenshot of the latest reviews", "look for a sign at the entrance in Street View". Keep the fallback alive until they've settled.

## 6. Remember

When they say how a night went, or reject a spot for a reason that will still hold next month:

1. Append it to `places.jsonl`, verdict `good`, `maybe` or `poor`, with their own words as the note. A new verdict on a known place replaces its line.
2. If it shows a standing preference, propose the one-line change to `preferences.md` and make it once they agree.
3. The files are usually symlinks into a private git repo. Commit those files only, and push, so other machines have them.

A spot they never visited isn't a park-up: leave it out.

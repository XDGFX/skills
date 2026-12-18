---
name: finance-tax-return
description: Prepare one personal tax return for one jurisdiction and year the way a careful tax agent would. Builds an evidence checklist, a sourced workpaper, a position for every judgement call, and a red-team check before lodging.
disable-model-invocation: true
---

One run prepares **one return**: one jurisdiction, one tax year. The person lodges it. The agent
prepares it, and every figure is traceable to evidence. Without an agent, the self-lodger's
deadline applies, so work back from it.

## The planning contract

Read the project's `AGENTS.md` first. It names where the evidence, tax-year workings, decisions
and jurisdiction research live, and the standing rules. Follow them. The jurisdiction's rules
(rates, offsets, levies, foreign-income treatment, exchange-rate method, form labels) come from
the project's research and the tax authority's site, never from memory. Verified beats recalled:
anything that changes by year is looked up for *this* year and logged with its source and date.

## 1. Scope

Write the header of `<year folder>/return.md`: jurisdiction, tax year, the person's residency
status for the year (with the decision or research behind it), the lodgement deadline that
applies to a self-lodger, and the method used to convert foreign amounts.

Done when every field is filled with a source.

## 2. Evidence checklist

Build the list of every document the return needs from:
- last year's return, which lines are likely to recur;
- the profile's accounts, employers, pensions and holdings;
- this year's decisions and logs (sales, moves, new accounts, side income);
- the tax authority's checklist for the return form.

Each line gives: the item, the expected document, the date range it must cover, and its status
(**have** or **fetch**).

Done when every income source, deduction, offset and disclosure the person could have is a line.

## 3. Gather

Find each document in the inbox (file it first), the evidence store and email. Send the person
one **fetch list** for the rest, including the tax authority's pre-filled data, and wait. Allow
time before the deadline for slow overseas documents. The deadline always wins: if a document
can't arrive in time, lodge on the best evidence and amend once it comes.

Done when every checklist line is **have**, or is an accepted _estimate_ with an amend-later
note.

## 4. Workpaper

In `return.md`, take every form label or box in order. For each: the amount, the evidence path,
the foreign amount and rate where converted, and the working. Reconcile against the pre-filled
data, explaining every difference. Total the return and estimate the result (tax payable or
refund) with the year's rates.

Done when every label has an amount with a source, and the pre-fill differences are explained.

## 5. Positions

List every judgement call: residency, source of income, foreign income and offsets, exchange
gains and losses, deductions with apportionment, anything that is a choice. For each, give the
position taken, the law or guidance it rests on, the confidence (high, medium or low), and the
amount at stake. A low-confidence position on a material amount gets one of three things: a
safer position, a disclosure, or a private ruling request, with the reason. Record new positions
as decisions.

Done when every judgement call in the workpaper has a position, a source and a confidence.

## 6. Red team

Hand the workpaper and evidence paths to a **fresh subagent** told to break it. Its brief:
re-derive every total from the evidence, find missing income, check each rate and threshold
against the authority's current pages, and argue against each position. Fix what it finds, or
answer it in the workpaper.

Done when every finding is fixed or answered.

## 7. Lodge

Give the person a label-by-label entry sheet for the online form. They enter and lodge it. File
the lodgement receipt in the evidence store, and record the receipt reference and date in
`return.md`. Compare the expected result with any tax set-aside, and set an action for the gap.

Done when the receipt is filed and its reference is in `return.md`.

## 8. After assessment

When the notice of assessment arrives, file it. Reconcile it against the workpaper, chase any
difference (a missing credit, an adjustment), and close the year's checklist. Carry open items
into next year's folder.

Done when the notice is filed and every difference is resolved or has a dated action.

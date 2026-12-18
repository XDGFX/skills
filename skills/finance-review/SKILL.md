---
name: finance-review
description: Periodic financial planning review (a check-in, valuations, net worth, tax, costs, goals, protection) ending in a written plan, if-then rules and actions the person decides.
disable-model-invocation: true
---

A review does the job of a paid planner's annual meeting. It's a **snapshot** (everything valued
at one date) measured against the **profile** that `finance-fact-find` produced, turned into a
plan and actions. The person decides each action. The review recommends, with numbers, and
states how confident it is.

| Kind | When | Steps |
|---|---|---|
| **full** | Once a year, soon after the person's main tax year ends | All |
| **half** | Six months after the full review | 1–5, 7, 9; step 4 covers only the in-year estimate, set-aside, residency and deadlines |
| **event** | After a life event (move, job, windfall, big purchase, inheritance) | 1–3, then the steps the event touches; name the ones skipped |
| **baseline** | The first review | All, comparing with nothing |

The **review date** is the valuation date (the end of the tax year, half-year or event day). The
**rate date** is the review date, or the last business day before it if the reference exchange
rate wasn't published that day.

## The planning contract

Read the project's `AGENTS.md` first. It names where the profile, decisions, evidence, tax-year
workings and jurisdiction research live; which exchange-rate source to use; and any standing
rules. Follow them. Every figure cites its evidence, or is marked _estimate_ with its method.
The profile's **Goals** and **Risk** sections are what the review measures against. If either
is missing, stop and ask the person to run `/finance-fact-find` first: without them, a review is
an audit, not a plan.

## 1. Check-in

Before any numbers, ask the person, in one batch:
- What has changed since the last review (work, home, relationships, health, plans)?
- What's coming up in the next 12 months (big costs, moves, travel, income changes)?
- Do the goals and risk level in the profile still feel right?
- Anything worrying you, or anything you want looked at?

Then read the latest review in `reviews/` and mark each of its actions **done**, **dropped** or
**carried**. Scan the decisions for anything with a date or trigger falling before the next
review.

Done when the person has answered, every previous action has a status, and due decisions are
listed. If the answers change goals or risk, ask the person to re-run those sections with
`/finance-fact-find` before going on.

## 2. Valuations

**Scope** is everything the person owns or owes. That means every line in the profile, plus
anything the sweep finds that the profile lacks. The sweep covers the inbox (file it first), the
evidence store's finance folders, and email from the last 12 months for provider names. Add new
holdings to the profile. Value use assets (vehicles, property) as an _estimate_ with its method.

**Freshness:** a value is **fresh** if its source is dated within 14 days of the review date;
anything older is **stale**. List every stale or missing line on one **fetch list** (provider,
document, as-at date), send it to the person, and wait. Carry stale values, marked with their
date, only once the person says go.

Done when every holding has a value marked fresh or stale and the person has answered the fetch
list.

## 3. Position

Append a row per holding to `reviews/net-worth.csv`
(`date,holding,provider,country,currency,value_native,value_home,value_other,source,fresh`, with
the project's two main currencies). Then:

- **Net worth** in each main currency. Show the change since the last review, and how much of it
  is exchange-rate movement. Mark the figure _indicative_ if any value is stale. A debt the
  person's decisions say will never be repaid (for example an income-contingent student loan)
  can sit outside the headline; show the figure with it too.
- **Split** by asset type, currency and provider.
- **Protection:** money per authorised firm against each country's compensation-scheme limit.
  The limits come from the project's jurisdiction research; confirm them on the regulator's
  site. Flag any firm over a limit.
- **Allocation:** long-term holdings against the target range in the profile's **Risk**.
  Anything outside the range is **drift** and gets a rebalancing action.
- **Goals:** for each goal, money set aside against what's needed, and on track or off track
  given the horizon and an assumed real return. State the assumption.

Done when every table is complete and every change over 5% has a stated cause.

## 4. Tax

For each jurisdiction, in its own currency and tax year:

- **Last year (full):** the return is lodged, or `finance-tax-return` is scheduled to finish
  before the deadline.
- **This year:** re-estimate the bill and compare it with any set-aside. A shortfall becomes an
  action to top up; a large surplus becomes an action to release it.
- **Residency:** day counts or ties against any limit the project tracks, including planned trips.
- **Rules:** confirm this year's rates, thresholds and allowances on the tax authority's site
  against what the project's research uses, and fix anything stale.
- **Allowances:** check each tax-advantaged allowance (retirement contributions, savings wrappers,
  offsets) for whether it's worth using this year.
- **Deadlines:** list the next 12 months', each with its date.

Done when the estimate, the set-aside gap (with its direction), residency, allowances and
deadlines are written down with sources.

## 5. Costs

Build a table of every platform, fund and account fee, with the annual cost in % and in money,
and the total. Flag any line clearly above a cheap equivalent. Give the cheaper option and the
10-year difference at a stated growth assumption. Check that promised refunds or offers actually
landed. Put any cost you can't find on the fetch list.

Done when every holding has a cost line.

## 6. Plan (full, baseline)

For each goal: where it stands, whether the strategy still fits, and what would change the
answer. Cover cash (the emergency fund in months of essential spend, rates against the current
best), investing (new money, the allocation), retirement saving, debts, and big purchases ahead.
Research anything new from primary sources.

Done when every goal has a status (on or off track) and a next step.

## 7. Protection and estate (full, baseline; event if relevant)

Work through the gap list in the profile's **Protection and estate**. For insurance, give the
need in money (for example income protection at a share of salary), what's held, and the gap.
For each estate gap (will, power of attorney, beneficiary nominations, cross-border assets),
give the next step and who must sign or witness it. The person signs, witnesses and buys, so each
of those becomes an action with a date.

Done when every gap on the list has a next step and a date, or is closed.

## 8. Rules and red team

Write the plan's **if-then rules**: the crash rule from the profile, a rebalancing band, what
happens to windfalls, and what triggers an event review. Then hand the draft review, together
with the evidence paths, to a **fresh subagent** told to break it. Its brief: find wrong figures,
stale rules, missed holdings, positions that don't follow from the law cited, and actions that
contradict the profile. Fix what it finds, or say why it's wrong.

Done when every red-team finding is fixed or answered in the review.

## 9. Actions and write-up

Write `reviews/YYYY-MM-DD-<kind>.md`, named by the review date. Its sections, in this order, so
reviews compare: **Summary** (eight lines at most), **Check-in**, **Snapshot**, **Changes since
last review**, **Goals**, **Tax**, **Costs**, **Plan**, **Protection and estate**, **Rules**,
**Actions**, **Fetch list**, **Open questions**.

Keep the shapes fixed too, so a script can render any review as a page:

- **Snapshot** gives step 3's parts their own `###` headings: **Split** (one table each for type,
  currency and provider, with a **Share** column), **Protection** (columns firm, held, limit,
  flag) and **Allocation** (a table whose growth row starts with "Growth" and ends with its share).
- **Goals** is a table with a **Status** column that opens with the status in bold.
- **Actions** is a numbered list, each item opening with the action in bold.
- Under the title, a `review-page` block records what the prose leaves loose: the growth range
  from the profile's **Risk**, where the plan takes growth (if it moves it), and each action's
  answer in list order, one of `proposed`, `accepted`, `changed`, `done`, `partly`, `deferred`,
  `rejected`:

  ```
  <!-- review-page
  band: 70-90
  target: 82
  actions: changed, accepted, rejected
  -->
  ```

Each action is one line: what, why, the money involved over the next 12 months (a figure or
_estimate_) and a due date, ranked by money. Then:

- Present the actions, each `proposed` in the block. The person accepts, changes or rejects each
  one; record the answer in the item and in the block. An accepted action that sets policy
  becomes a decision.
- Update the profile to match the snapshot, and add any deadlines the project tracks.
- If the planning contract names a script that renders the review as a page, run it after the
  final commit and show the page to the person.

Done when the review, CSV rows and profile are committed, every action has the person's answer
in both places, and any page the contract names is rendered.

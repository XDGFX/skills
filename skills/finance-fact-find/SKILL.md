---
name: finance-fact-find
description: Onboarding interview a financial planner would run (life plans, goals, risk, protection and estate) that writes the client profile every later review measures against.
disable-model-invocation: true
---

The fact-find is the planner's first meeting, done by interview. It produces the **profile**: life
plans, goals, risk level and target allocation, protection and estate status, and preferences.
`finance-review` and `finance-tax-return` measure against it, so a vague profile makes every later
answer vague.

Run it once at the start, again every three years, and again after a life event (move, partner,
child, job change, inheritance, illness). On a re-run, show the previous answers and ask only
what has changed.

## The planning contract

Read the project's `AGENTS.md` first. It names where the profile, decisions and evidence live,
and any standing rules (for example "no adviser", or how to treat grey areas in providers'
terms). Follow those rules and don't re-ask them. If the project names no profile file, use
`profile.md` at the project root and decisions in `decisions/NNNN-title.md`.

## How to interview

- **Evidence first.** Read what the project already holds (profile, statements, payslips,
  decisions) and ask the person only to *confirm* what the files say.
- **Batches.** Ask three to five questions, then end the turn and wait. Use multiple-choice
  questions where the answer is a choice. Free text is for plans and feelings.
- **Their words.** Record answers close to how they were said, dated. A goal in the person's own
  words beats a tidied one.
- **Gather, then recommend.** The interview only records. Note any advice that occurs to you
  under Open questions for `finance-review`.

## 1. Prepare

Draft a **known / confirm / ask** list covering every section from 2 to 7: what the files settle,
what they suggest but need confirming, and what only the person can say.

Done when every section has its list.

## 2. Life and horizon

Household and dependants; where they live now and expect to live (each country with ties:
residency, assets, pensions, citizenship); housing plans (rent, buy, where, when); career and
working pattern; when they'd like to work less or stop; health only so far as it bears on
insurance or horizon.

Done when each country with ties has its ties listed and each plan has a rough date.

## 3. Cash flow

Income sources, how secure each is, and expected changes. Spending comes from **actuals**: the
last 12 months of statements, grouped into essential and discretionary. Ask the person only to
explain anomalies and big irregular costs coming up. Work out the monthly essential spend. Every
other section uses it.

Done when the essential monthly spend is a figure with its source.

## 4. Goals

For each goal: a name, an amount in today's money, a target date, a priority (**need**, **want**
or **wish**) and how flexible it is (date, amount, or neither). Prompt for the usual ones the
person might not volunteer: emergency fund, house deposit, a car or vehicle, a career break,
family, retirement or financial independence, helping others, giving.

Done when every goal has all five fields.

## 5. Risk

Three separate measures, then one decision. Keeping them separate is the point: the UK regulator's
guidance, FCA FG11/05 (*Assessing suitability*), names mixing them as the most common failure.

1. **Willingness**: how much volatility the person is *willing* to accept. Run the questionnaire
   in [`risk-questions.md`](risk-questions.md) and score it.
2. **Capacity for loss**: how much a fall would *damage their plans*, worked out from their
   numbers rather than asked:
   - months of essential spend held in cash;
   - for each goal, the years until the money is needed;
   - how secure their income is;
   - what a 30% and a 50% fall in equities would do to each **need** goal, in money and in
     delay.

   Rate capacity low, medium or high, and show the working.
3. **Knowledge and experience**: what they've held, and what they actually did in a past fall
   (sold, held, bought). Past behaviour outweighs stated intentions.
4. **Decision**: the risk level (1–5) is the *lower* of willingness and capacity, unless the
   person knowingly chooses otherwise after you've stated the consequence in money. Turn it into
   a **target allocation**: a range for growth assets (equities) and for defensive assets (cash,
   bonds). Then write a **crash rule** with the person: what they'll do if equities fall 30%. For
   example: "hold, rebalance back into the range, don't sell".

Done when willingness has a score, capacity has its working, and the risk level, allocation
range and crash rule are agreed.

## 6. Protection and estate

- **Insurance:** what's held (life, total and permanent disability, income protection, trauma,
  health). Who would be hurt if the person's income stopped or they died. Note any cover inside
  pension or retirement funds.
- **Estate:** whether a will exists, which country's law it was made under, and which assets it
  covers. With assets in more than one country, note each country's succession and
  inheritance-tax reach.
- **Power of attorney:** enduring or lasting, financial and medical.
- **Nominations:** beneficiary nominations on every pension or retirement fund.

Done when there's a gap list. Each gap is one line with a next step. Fixing the gaps belongs to
`finance-review`.

## 7. Preferences

- How hands-on they want to be, and how much complexity they'll put up with for a saving.
- Ethical exclusions.
- Platforms or institutions they distrust or prefer.
- How often they want reviews, and how they want reminders.

Done when each of the four has an answer.

## 8. Write-up

1. Update the profile with dated sections: **Life plans**, **Cash flow**, **Goals**, **Risk**
   (scores, working, level, allocation, crash rule), **Protection and estate** (with the gap
   list), **Preferences**.
2. Record a decision, "Fact-find YYYY-MM-DD", holding the risk level, target allocation and crash
   rule, and why.
3. Show the person a one-screen summary and ask: "Is this you?" Correct until they say yes.

Done when the person has confirmed the summary and the profile and decision are committed.

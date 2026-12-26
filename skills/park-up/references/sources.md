# Sources

## Camping apps

None has an open API. Outside `find`, read what a person would read, a few pages at a time, and never bulk-collect.

| App | How to use it |
|---|---|
| CamperMate | Find single place pages by web search (`site:campermate.com <town> free campsite`) and read the few that matter. Its terms forbid systematic extraction, and `/api/` is off limits. |
| WikiCamps | Reviews live in the app, not on the web. Send the user to a pin and ask for a screenshot. Strongest Australian coverage. |
| park4night | Built into `find` and `reviews`, through its app's own feed. The feed is unofficial and its owners ask people not to parse it, so stay sparing: one search per place, reviews for five at most, nothing saved. If it refuses, don't work around it: ask the user for a screenshot. |
| iOverlander | Allows reference use. Reach a place through web search. |

Search a rest area under every name `find` and `look` give for it, plus the nearest town: listings and OpenStreetMap often disagree. Exploroz and owners' club listings carry stay limits.

Also worth a search: the council's own page on camping or overnight parking, the state road authority's rest area list with stay limits, national park alerts and bookings, and showground or pub stays.

## What `find` and `look` use

OpenStreetMap, Open-Meteo, OSRM (drive times without traffic), Esri World Imagery, and state aerials for Queensland and NSW. Elsewhere, Esri alone. Esri's terms don't settle whether keyless use is allowed, so keep to the handful of images a night needs. In central Brisbane or Sydney a car park list is long; search a smaller `--km` around where they want to be.

## Brisbane

- `look` adds council sign plates within 80 m. An `arrow` points along the kerb the plate governs. A plate on the far kerb is listed too.
- Taringa, Indooroopilly and St Lucia were judged spot by spot in October 2026, with sign rules parsed. The good ones that allow a night:

  ```sh
  curl -s https://raw.githubusercontent.com/XDGFX/parkup/main/public/candidates.json | jq -c '.candidates[]
    | select(.overnight and .evaluation.verdict == "good")
    | {street, suburb, kind, at: (.evaluation.best_section.points // .line // [.point])[0], plates, cautions, why: .evaluation.summary}'
  ```

  Coordinates there are `lon,lat`. Swap them for `look`.

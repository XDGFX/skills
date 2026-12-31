# Adding a site

[api-anything](https://github.com/goodnight000/api-anything) learns a site's requests. Its
[authoring guide](https://github.com/goodnight000/api-anything/blob/main/skills/api-anything/references/authoring.md)
is the method. Learn with `API_ANYTHING_LOCAL_ONLY=1`, which stops it sharing what it learns.

Learning writes `~/.api-anything/sites/<site>.json`. Bring it here as:

- `sites/<site>/spec.json`: the learned file. This repo is public, so first blank every signature, timestamp,
  token and session `ref` slot the operation still works without. Give each operation a `checks` entry
  that sets every optional param.
- `sites/<site>/cookies.json` (optional): preferences such as region or currency, with `"expires": -1`. Sign-ins stay out of
  the repo; `api-anything login` keeps them on the machine.
- `sites/<site>/NOTES.md`: which answers mislead, and what isn't covered.

Add the site to the description in `SKILL.md`. Done when `./api verify <site>` passes with
`API_ANYTHING_HOME` set to an empty folder, and one operation's values match the site's own page.
`verify` checks that data comes back, not that it is right: it passes with the wrong currency.

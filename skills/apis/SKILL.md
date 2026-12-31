---
name: apis
description: >
    Command-line APIs for websites that offer none, as JSON. Sites: AliExpress (search, price, stock,
    variants, shipping to Australia, reviews). Use when the user wants products or prices from one of
    these sites, or asks to add a site.
---

# apis

`./api`, beside this file, calls a site's operations:

```sh
./api ops aliexpress
./api aliexpress searchProducts query='m3 heat set inserts' sort=total_tranpro_desc maxPrice=20
./api aliexpress getProduct productId=32821301992 --fields title,price,shipping,stock
```

Read `sites/<site>/NOTES.md` before the first call to a site: it says which answers mislead.

A failed call's `reason` and `next` say what to do. On `blocked`, stop and tell the user; the site is
refusing automated reads. When an answer looks wrong, `./api verify <site>` shows whether the site changed.

`./api serve` is the same over HTTP, and `./api mcp` over MCP.

## Adding a site

Read [ADDING.md](ADDING.md).

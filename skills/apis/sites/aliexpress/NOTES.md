# AliExpress

Signed out, priced in AUD, delivered to Australia (`cookies.json` sets the region). If an answer is not
in AUD, the region was lost: delete `~/.local/share/apis/aliexpress.cookies-set` and call again.

- **Quote prices from `getProduct` or `getVariants`.** The search price can be another variant's or a
  promotion's, and has been seen at twice the product page's.
- Product pages say tax is excluded: tell the user GST may be added at checkout.
- `getProduct` prices the preselected variant. When the user cares which one they get, use
  `getVariants`: a SKU's `path` (`propertyId:valueId`) names its entry in `options`, and its `skuIdStr`
  its entry in `prices`.
- A search row with `promo` and no `price` is a new-customer offer; `getProduct` has its price.
- AliExpress fills a search that matches nothing with unrelated products, so check titles against the query.
- An unknown product id answers `{}`.
- Review `score` is out of 100, 20 a star. `filter=local` keeps buyers in Australia.
- A listing opens at `https://www.aliexpress.com/item/<productId>.html`.
- Coupons, cart, orders and anything signed in are not covered.

`getProduct` and `getVariants` run the page in a browser (3-9 s) because the site signs that request.

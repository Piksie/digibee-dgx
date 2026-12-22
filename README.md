# digibee-dgx

Motion for the **DGX** sections on the Digibee Webflow site (Home v3 sandbox).

- `src/dgx.js` — one file, no dependencies. It runs only on pages that contain a
  `[data-dgx="story"]` wrapper and touches nothing outside it.
- In the Webflow Designer custom code doesn't run, so the sections stay static there.

## Using it in Webflow

One Code Embed (or page footer code) on the page that holds the sections:

```html
<script defer src="https://cdn.jsdelivr.net/gh/Piksie/digibee-dgx@v0.1.0/src/dgx.min.js"></script>
```

jsDelivr minifies `.min.js` automatically. Pin a tag (`@v0.1.0`) so a push never changes the live page
until the embed is pointed at a new tag. The repository must be public for jsDelivr to serve it.

## Versions

- **v0.1.0** — Problem section: entrance, spawn-in of the card drawings, hover spotlight.

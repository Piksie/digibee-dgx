# digibee-dgx

Motion for the **DGX** sections on the Digibee Webflow site (Home v3 sandbox).

- `src/dgx.js` — one file, no dependencies. It runs only on pages that contain a
  `[data-dgx="story"]` wrapper and touches nothing outside it.
- In the Webflow Designer custom code doesn't run, so the sections stay static there.

## Using it in Webflow

One Code Embed (or page footer code) on the page that holds the sections:

```html
<script defer src="https://cdn.jsdelivr.net/gh/Piksie/digibee-dgx@035e259730649b92414733d8789592ca176b192a/src/dgx.min.js"></script>
```

jsDelivr minifies `.min.js` automatically. The link is pinned to a commit, so a later push never changes the live page
until the embed is pointed at a newer commit (or at a tag/release you create on GitHub). The repository must be public for jsDelivr to serve it.

## Versions

- **v0.4.1** (`035e259`) — Hand-over: the drawing's height follows the real scroll like its sticky stage, so fast scrolls no longer make it lurch at the catch and release.
- **v0.4.0** (`12c21b8`) — How it works: Enterprise Architect, Business Analyst rewrites the brief, Integration Engineer adds the documents and fixes each details tile; labels hug their text; phones get text then each step's own graphic (no sticky, no crumbs); hand-over also on tablets and phones; no hover effects on touch; Webflow breakpoints (991/767/479).
- **v0.3.1** (`152fc1b`) — Hand-over keeps 1px strokes, matching the page's non-scaling SVG strokes.
- **v0.3.0** (`033203c`) — Hand-over: the Poor cost controls staircase folds into the platform hexagon above “You need an AI-native integration platform”, with the beige → dark colour flow and the fade back after How it works (desktop ≥992px; append `#static` to the URL to turn it off).
- **v0.2.0** (`79abb90`) — Dark band: quote reveal, Digital Worker card dither and cursors, How it works (canvas, crumbs, tabs). Each part runs in its own try block.
- **v0.1.0** (`e3e6449`) — Problem section: entrance, spawn-in of the card drawings, hover spotlight.

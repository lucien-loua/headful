# Typography

Sizes, rhythm, fonts, line breaks, and digits that stay put.

## Sizes and Rhythm

- **Few sizes, clear steps.** Four to six sizes carry a whole product. Two that differ by 1px look like a mistake. Product UI wants small steps (12, 14, 16, 20, 24); a landing page can take larger ones.
- **Line height shrinks as text grows:** about 1.5–1.6 for body, 1.2–1.3 for headings, 1–1.1 for display sizes. Write it without a unit so that it follows the font size.
- **Letter spacing** tightens slightly on large text (about -0.02em) and opens on small capitals (about 0.05em). Leave body text alone.
- **Weight before size.** In dense UI, 500 against 400 separates a label from its value better than 2px more. Skip weights under 400 at small sizes.
- **Sizes in `rem`**, so that the browser's text setting works. With `clamp()`, keep a `rem` part next to the `vw`, or zoom stops enlarging the text: `clamp(2rem, 1.2rem + 3vw, 4rem)`.
- **Real characters:** “ ” and ’, … instead of three dots, – for ranges, × for dimensions.

## Loading Fonts

Text that swaps font mid-read shifts the whole page. Use WOFF2, preload only the one or two files seen first, subset them, and tune the fallback to take the same space:

```css
@font-face {
  font-family: "Brand";
  src: url("/brand.woff2") format("woff2");
  font-weight: 100 900; /* one variable file instead of five */
  font-display: swap;
}
@font-face {
  font-family: "Brand Fallback";
  src: local("Arial");
  /* From the two fonts' metrics: size-adjust matches the average width,
     the overrides are the web font's ascent, descent and line gap divided by it */
  size-adjust: 104%;
  ascent-override: 93%;
  descent-override: 24%;
  line-gap-override: 0%;
}
body { font-family: "Brand", "Brand Fallback", sans-serif; }
```

`size-adjust` alone isn't enough: it also shrinks or grows the line height, so the text still jumps when the web font arrives (30px over five lines in a test, against 35px with no adjustment); with the three overrides it moved 0px in Chromium and WebKit. The framework's font tooling (`next/font`, Nuxt's `@nuxtjs/fontaine`, Capsize) computes these values. Where a late font isn't worth any jump, use `font-display: optional` and preload the file: the font is used when it arrives within about the first 100ms (fast connections, the cache), and otherwise the fallback stays on that page, with no swap. Without the preload, Chromium missed that window even from a local server.

A synthetic bold or italic, drawn by the browser when the file is missing, looks smudged. Load the style or don't use it.

## Links in Text

Underline links inside paragraphs: colour alone is invisible to many people. Make the line quiet instead of removing it:

```css
p a { text-decoration-thickness: from-font; text-underline-offset: 0.15em; }
```

## Line Breaks

A title that ends with one word alone on its last line looks like an accident. Two values fix two different cases:

```css
:is(h1, h2, h3, .card-title) { text-wrap: balance; } /* lines of similar length */
:is(p, li, dd, figcaption) { text-wrap: pretty; }    /* no lonely last word */
```

- `balance` narrows the whole block, which is right for a title and odd for a paragraph. Browsers also give up on long blocks: past 6 lines in Chromium, 10 in Firefox.
- `pretty` costs a little layout time. Skip it on very long articles, and on code or anything preformatted.
- Neither belongs on text that is being edited: lines would move as the person types.
- In a box that changes width, such as a collapsing panel, fix the text's width first ([app-ui.md](app-ui.md)).

Keep a number with its unit and a name with its title using a non-breaking space: `12&nbsp;kg`, `49&nbsp;€`.

## Weight on macOS

macOS thickens glyphs, so light text on a dark background looks bolder there than in the design file. Turn that off once, on the root element, and never per component, or weights stop matching each other:

```css
:root {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
```

Other systems ignore both lines.

## Digits That Stay Put

In most fonts a `1` is narrower than an `8`, so a running timer shivers and a column of amounts has a ragged edge. Give every digit the same width:

```css
td.amount, .timer, .badge-count { font-variant-numeric: tabular-nums; }
```

Ask one question: will this number change in place, or be compared with the one above it? If so, use it. A price in a hero, a phone number or a version reads better with the font's normal spacing.

Check the `1` afterwards: some fonts, Inter among them, swap in a wider shape. Right-align amounts as well, or equal widths won't line up the decimals.

## Bold Without Pushing

A heavier weight is also wider. A nav link that turns bold on hover or when it becomes the current page (in Roboto Flex at 18px, "Pricing" grows from 54px to 57px) shoves every link after it sideways.

**If the font has a grade axis** (`GRAD`: Roboto Flex and a few others; check the font's axes), grade darkens the strokes without changing the width:

```css
nav a { transition: font-variation-settings 150ms var(--ease-out); }
nav a:hover, nav a[aria-current="page"] { font-variation-settings: "GRAD" 150; }
```

`font-variation-settings` replaces the whole list: if the element already sets another axis there, repeat it (`"GRAD" 150, "opsz" 32`).

**Otherwise**, and Inter is among them, reserve the bold width so switching to bold changes nothing around it:

```css
nav a { display: inline-flex; flex-direction: column; }
nav a::after {
  content: attr(data-text) / ""; /* <a data-text="Pricing">Pricing</a>: an invisible bold copy */
  font-weight: 600; height: 0; overflow: hidden; visibility: hidden;
  pointer-events: none;
}
nav a:hover, nav a[aria-current="page"] { font-weight: 600; }
```

The link is now as wide as its bold version in both states. Keep the `/ ""` and `visibility: hidden`, or screen readers announce the link name twice ("Docs Docs").

Fonts whose weights all share one width (Recursive, many monospace fonts) need neither. A colour or underline change on hover moves nothing either, and is often enough.

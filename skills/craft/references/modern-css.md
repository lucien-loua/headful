# Modern CSS Worth Reaching For

What the browser can now do without JavaScript or a dependency. Before relying on anything here, check the project's browser targets (`browserslist`, or its analytics). Support moves quickly, so look it up on web.dev/baseline rather than trusting memory.

Two questions decide how to use a feature:
1. **If it is missing, does the page still work?** If yes, use it and leave the rest as it is.
2. **If not,** write the fallback first and put the new version in `@supports`.

## Solid Ground

| Instead of | Use |
| --- | --- |
| A class toggled on the parent by JavaScript | `:has()` |
| Media queries for a reusable component | Container queries: `container-type: inline-size`, `@container (min-width: 30rem)` |
| Margins on children, negative margins | `gap` in flex and grid |
| `top: 0; right: 0; bottom: 0; left: 0` | `inset: 0` |
| Padding tricks for ratios | `aspect-ratio` |
| Specificity wars | `@layer`, and `:where()` for defaults that are easy to override |
| A preprocessor for nesting | Native nesting |
| Nested cards whose rows don't line up | `grid-template-rows: subgrid` |
| Hand-picked hover colours | `color-mix()` |
| Two theme blocks for each value | `light-dark()` with `color-scheme` |
| Errors shown before typing | UI SDK's `Field` (`data-invalid` after a submit), or `:user-invalid` instead of `:invalid` |
| A hand-written focus trap | UI SDK's `Dialog`, or `<dialog>` with `showModal()` and `inert` |

```css
/* A field and its label react to the input inside */
.field:has(:user-invalid) { --line: var(--destructive); }

/* The card adapts to its column, not to the window */
.card-slot { container-type: inline-size; }
@container (min-width: 28rem) { .card { grid-template-columns: 8rem 1fr; } }

/* As many columns as fit, never wider than the screen */
.cards { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fill, minmax(min(16rem, 100%), 1fr)); }
```

## Fine as an Extra

Without support, these simply do nothing. The page still works.

| Feature | Gives |
| --- | --- |
| `text-wrap: balance`, `pretty` | Better line breaks |
| `@starting-style`, `transition-behavior: allow-discrete` | Enter and exit for `display: none` |
| `interpolate-size: allow-keywords` | Transition to `height: auto` |
| `field-sizing: content` | A textarea that grows with its text (bound it: [forms-and-keyboard.md](forms-and-keyboard.md#form-fields)) |
| `animation-timeline: view()`, `scroll()` | Motion tied to scrolling, off the main thread ([scroll-scenes.md](scroll-scenes.md)) |
| View transitions | Continuity between two screens |
| `scrollbar-gutter`, `scrollbar-color` | Steady layout, scrollbars that match ([scrollbars.md](scrollbars.md) for a bar of your own) |
| `text-box: trim-both cap alphabetic` | Text centred on its letters, not its line box |
| `corner-shape: superellipse(1.25)` | Corners that ease into the edge ([surfaces.md](surfaces.md#continuous-corners)) |

```css
:root { interpolate-size: allow-keywords; }
details::details-content {
  block-size: 0; overflow: clip;
  transition: block-size 220ms var(--ease-out), content-visibility 220ms allow-discrete;
}
details[open]::details-content { block-size: auto; }

@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .reveal { animation: fade linear both; animation-timeline: view(); animation-range: entry 0% entry 60%; }
  }
}
@keyframes fade { from { opacity: 0; } }
```

Without `interpolate-size`, which is most browsers today, animate one grid row from `0fr` to `1fr` ([animations.md](animations.md#expanding-and-collapsing)).

## Needs a Fallback

- **Anchor positioning**: without it the popover lands in the wrong place. See [overlays.md](overlays.md).
- **Customisable `<select>`** (`appearance: base-select`): elsewhere it stays a native select, so make sure that version is good enough.
- **Masonry layouts** (`display: grid-lanes`, still arriving): use columns, a plain grid, or the short script in [performance.md](performance.md#read-layout-then-write).

## Small Switches

```css
*, ::before, ::after { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
input, button, textarea, select { font: inherit; color: inherit; }
img, svg, video { display: block; max-width: 100%; }
img, video { height: auto; }
button { -webkit-tap-highlight-color: transparent; } /* only with a visible :active style */
.carousel { scroll-snap-type: x mandatory; }
.carousel > * { scroll-snap-align: start; }
@media print { nav, .toolbar { display: none; } }
```

Check the project's reset before adding any of these: most are already there.

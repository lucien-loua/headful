# Colour

Building a palette, giving colours a job, and checking that people can read them. For dark mode, see [layout-and-theme.md](layout-and-theme.md).

## Mostly Neutral

An interface is about nine parts neutral to one part colour. Colour then means something: this is the action, this is selected, this is wrong. When everything is coloured, nothing stands out.

- One accent, used for the primary action, selection, links and focus.
- Four status colours at most: success, warning, danger, info. Never use danger red as decoration.
- Give the neutrals a trace of the accent's hue (chroma around 0.005–0.015). Pure grey looks dead beside a strong colour.

## Building a Scale

Work in OKLCH. Its lightness matches what the eye sees, so a yellow and a blue at the same `L` look equally light. In HSL they don't.

```css
:root {
  --hue: 255;
  --accent-50:  oklch(0.97 0.02 var(--hue));
  --accent-200: oklch(0.88 0.07 var(--hue));
  --accent-500: oklch(0.62 0.19 var(--hue));
  --accent-600: oklch(0.54 0.19 var(--hue)); /* white text passes 4.5:1 */
  --accent-900: oklch(0.30 0.09 var(--hue));
}
```

Lower the chroma at both ends: very light and very dark tones can't hold much of it, and the browser clips what doesn't fit.

## Names That Describe a Job

Components never use `blue-600`. They use what the colour is for, in pairs, so that text and background always change together:

| Token | Used for |
| --- | --- |
| `--bg`, `--surface`, `--raised` | Page, card, menu or dialog |
| `--text`, `--text-muted` | Reading text, secondary text |
| `--border`, `--border-strong` | Dividers; field outlines (3:1) |
| `--accent`, `--on-accent` | Primary action and the text on it |
| `--danger`, `--on-danger`, `--danger-soft` | Delete button, its text, error background |

Derive the states instead of picking each one by hand:

```css
.button { background: var(--accent); color: var(--on-accent); }
.button:hover { background: color-mix(in oklch, var(--accent), black 8%); }
.row:hover { background: color-mix(in oklch, var(--text) 4%, transparent); } /* works in both themes */
```

## Contrast

- Text 4.5:1. Large text (24px, or 19px bold) 3:1. Icons, field outlines and focus rings 3:1.
- Measure the colours actually painted, opacity included, on every background they sit on. Muted text on a hovered row is the usual failure.
- Never set muted text by lowering `opacity` on a block: it fades icons and links too.
- Disabled controls are exempt, but people still need to read them.
- About one man in twelve has trouble with red and green. Pair every status colour with an icon or a word.

Compute ratios with a tool or a script; they can't be judged by eye.

## Gradients and Transparency

- Mix in OKLCH or OKLab (`linear-gradient(in oklab, …)`). Two vivid colours mixed in sRGB go grey in the middle.
- A grey written `oklch(1 0 0)` has a hue of 0, which is red, and an OKLCH mix with it travels from there: white mixed with 12% of a blue accent comes out pink, the tint of a selected row. Give greys no hue (`oklch(1 0 none)`) or the palette's own, or mix tints in OKLab, which has no hue to travel. `white`, `#fff` and `transparent` are safe.
- Keep both ends close in hue and lightness. A background gradient should be felt, not seen.
- A fade to nothing goes to the same colour at zero opacity.
- Over photos, put a dark gradient under white text. Don't count on the photo.

## Small Places People Notice

```css
:root { accent-color: var(--accent); }        /* native checkboxes, radios, ranges */
::selection { background: color-mix(in oklch, var(--accent) 25%, transparent); }
input, textarea { caret-color: var(--accent); }
```

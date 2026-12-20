# Colour

Building a palette, giving colours a job, and checking that people can read them. For dark mode, see [layout-and-theme.md](layout-and-theme.md).

## Mostly Neutral

An interface is about nine parts neutral to one part colour. Colour then means something: this is the action, this is selected, this is wrong. When everything is coloured, nothing stands out.

- One brand colour, used for the primary action, selection, links and focus.
- Four status colours at most: success, warning, danger, info. Never use danger red as decoration.
- Give the neutrals a trace of the brand's hue (chroma around 0.005–0.015). Pure grey looks dead beside a strong colour.

## Building a Scale

Work in OKLCH. Its lightness matches what the eye sees, so a yellow and a blue at the same `L` look equally light. In HSL they don't.

```css
:root {
  --hue: 255;
  --brand-50:  oklch(0.97 0.02 var(--hue));
  --brand-200: oklch(0.88 0.07 var(--hue));
  --brand-500: oklch(0.62 0.19 var(--hue));
  --brand-600: oklch(0.54 0.19 var(--hue)); /* white text passes 4.5:1 */
  --brand-900: oklch(0.30 0.09 var(--hue));
}
```

Lower the chroma at both ends: very light and very dark tones can't hold much of it, and the browser clips what doesn't fit.

## Names That Describe a Job

Components never use `blue-600`. They use what the colour is for, in pairs, so that text and background always change together. When the project has no names of its own, take shadcn's and extend them: a theme from shadcn or a theme generator then drops in, and people and agents already know each job.

| Token | Used for |
| --- | --- |
| `--background`, `--foreground` | The page and its text |
| `--card`, `--popover` (each with `-foreground`) | A card; a menu, dialog or anything raised above the page |
| `--primary`, `--primary-foreground` | The brand: primary action, selection, links, and the text on it |
| `--secondary`, `--muted` | Quiet fills: a secondary button; group fills, tracks, skeletons |
| `--muted-foreground` | Secondary text |
| `--accent`, `--accent-foreground` | Hover and highlighted items. Not the brand |
| `--destructive` | Delete button, error text |
| `--border`, `--input`, `--ring` | Dividers; field outlines at 3:1; the focus ring |
| `--radius` | The base radius the others are computed from ([surfaces.md](surfaces.md#radius-grows-with-size)) |

What shadcn leaves out gets a name in the same pattern, never a second system beside it: `--destructive-foreground` for the text on a filled delete button, `--primary-soft` and `--destructive-soft` for tinted backgrounds, `--success` and `--warning`, `--accent-pressed` for a held or open item, and spacing from `--spacing`, the 4px unit shadcn builds on ([layout-and-theme.md](layout-and-theme.md#from-the-inside-out)).

- `--accent` is the hover fill. A project that used "accent" for its brand colour maps that to `--primary`, or every menu item lights up in blue.
- shadcn's default `--input` is as faint as `--border`, about 1.3:1 on white. Where a field's outline is what shows it is there, it needs 3:1: keep the name, darken the value. A field set into its surface uses the card's edge at rest and `--input` under Increase Contrast ([surfaces.md](surfaces.md#a-fields-edge)).
- shadcn writes dark values under a `.dark` class. Set the class whenever dark is on screen, the system's choice included, or write each token once with `light-dark()` and set the class as well, so a pasted theme still switches ([layout-and-theme.md](layout-and-theme.md#colour-and-dark-mode)).
- Mixing `--accent` from the text (`color-mix(in oklab, var(--foreground) 5%, transparent)`) instead of a fixed grey keeps one hover for rows on a card and items in a menu.

Derive the states instead of picking each one by hand:

```css
.button { background: var(--primary); color: var(--primary-foreground); }
.button:hover { background: color-mix(in oklch, var(--primary), black 8%); }
.row:hover { background: var(--accent); } /* color-mix(in oklab, var(--foreground) 5%, transparent): works in both themes */
```

## Contrast

- Text 4.5:1. Large text (24px, or 19px bold) 3:1. Icons and focus rings 3:1. A field's outline 3:1 when nothing else shows the field is there (no visible label, icon or text in it), and always under `prefers-contrast: more`.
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
:root { accent-color: var(--primary); }        /* native checkboxes, radios, ranges */
::selection { background: color-mix(in oklch, var(--primary) 25%, transparent); }
input, textarea { caret-color: var(--primary); }
```

# Layout, Mobile and Theme

## Spacing Carries Meaning

Space inside a group must be smaller than space between groups. If a label sits as far from its own input as from the previous one, the eye can't pair them.

Use the project's spacing scale. A lone `13px` is either an optical correction (leave a comment) or a mistake. Let the parent own spacing with `gap`; margins on children leak when components move.

### From the inside out

Space grows at each step out from the content, like rings: a part's own insides, the parts of one group, a container's padding, the blocks of a section, the sections of the page. Each ring is at least as wide as the one inside it, so the nesting reads without a single line. Corners follow the same rings ([surfaces.md](surfaces.md#corners-inside-corners)).

| Ring | Between | Phone | Wider |
| --- | --- | --- | --- |
| Inside a part | An icon and its label, a box and its text | 6–8 | 6–8 |
| One group | A field and its button, filters in a row, chips | 8 | 8 |
| Attached | A toolbar and the table it filters, a count under its list, cards side by side | 12 | 12 |
| A container's padding | A card, a group's rows | 16 | 16; 24 in a dialog |
| Blocks of a section | A heading and what follows, a summary and its list | 24 | 24 |
| Sections | | 32 | 48 |
| Page margin | | 16 | 24 from 640px, 32 from 1024px |

```css
:root {
  --spacing: 0.25rem;                       /* the 4px unit shadcn and Tailwind build on */
  --gap-group: calc(var(--spacing) * 2);    /*  8 */
  --gap-attached: calc(var(--spacing) * 3); /* 12 */
  --pad-box: calc(var(--spacing) * 4);      /* 16 */
  --gap-block: calc(var(--spacing) * 6);    /* 24 */
  --gap-section: calc(var(--spacing) * 8);  /* 32, then 48 */
  --page-margin: calc(var(--spacing) * 4);  /* 16, then 24 and 32 */
}
@media (min-width: 640px) { :root { --gap-section: calc(var(--spacing) * 12); --page-margin: calc(var(--spacing) * 6); } }
@media (min-width: 1024px) { :root { --page-margin: calc(var(--spacing) * 8); } }
```

- **A container's padding is at least the gap between its children.** Otherwise they cling to its edge more than to each other.
- **Boxes side by side can sit closer than their own padding**, because their edges already separate them: cards 12px apart with 16px inside. Never closer than 8px.
- **What a block acts on sits closer than what comes before it.** Filters sit 12px above the table they filter and 24px below the totals; the count of rows sits 12px under its table. The gap says what belongs to what.
- **Boxes stacked in one column share one inset.** The text of every card, group and table starts the same distance from its edge, so the eye runs down one line.
- **One content edge for the page.** The top bar's first glyph, the heading, the cards and the table start on one vertical line and end on another. Give the bar the page's column, and let a ghost button at that edge hang out by its padding, so its label, not its hover fill, sits on the line. An icon button hangs by the space beside its icon:

  ```css
  .topbar { padding-inline: max(var(--page-margin), (100% - var(--page-max)) / 2 + var(--page-margin)); } /* the page's column */
  .topbar .back { margin-inline-start: -8px; padding-inline: 8px 12px; } /* the chevron sits on the edge */
  .topbar .icon-button:last-child { margin-inline-end: -11px; } /* an 18px icon in a 40px target */
  ```

- **One container for the whole site.** The top bar is the same on every page: same width, same edges, so it never moves when people go from one page to the next. A page that sets its own `--page-max` drags the bar with it. The content then fills that container: its left edge meets the bar's first word and its right edge the bar's last icon. A column that stops short of the right edge reads as a misalignment once the bar spans the width, so limit the length of the lines, not the column: a form card, a table or a picture runs to the edge, and an article's paragraphs stop at a reading width while its picture spans.

  ```css
  :root { --page-max: 1120px; --page-margin: 16px; } /* once, for the site */
  .page { box-sizing: border-box; width: min(var(--page-max), 100%); margin-inline: auto; padding-inline: var(--page-margin); }
  .prose p { max-width: 65ch; } /* the lines stop early, not the column */
  ```

  Open every page at the same width: the bar's first glyph and its last icon don't move, and the widest box on each page ends under that icon.

- **What the page hides stays hidden.** A class that sets `display` (`grid`, `flex`) beats the `hidden` attribute, so a sold-out form or an empty state the script hid shows up anyway, half filled. Patching each class misses the next one: reset it once. An element that must keep its place while hidden says so with its own `!important`:

  ```css
  [hidden]:not([hidden="until-found"]) { display: none !important; }
  .toolbar > [hidden] { display: flex !important; visibility: hidden; } /* hidden, but holding its space */
  ```

  When a test checks what is hidden, it checks what shows (`isVisible()`, or the box's size), not the attribute.

- **Text keeps its distance from its own edges.** A table cell keeps 10–12px above and below its text, so a name that wraps grows the row instead of touching its lines.
- **On a phone the outer rings step down, the inner ones don't.** Margins go to 16 and sections to 32, but parts of a group stay 8px apart and targets stay 44px tall. iOS and Android both keep about 16 points of side margin on a phone.
- **Facts that were cards side by side become rows of one group on a phone**, with separators (below). Three cards stacked 8px apart, each holding one line, read as three unrelated things. Switch in one step, from all across to one column, at the same width as the group: an `auto-fit` grid passes through two cards and an orphan on the way, and a group's separators then cut across its columns.

  ```css
  .totals { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--gap-attached); }
  @media (max-width: 699px) { .totals { grid-template-columns: 1fr; gap: 0; } } /* and the group's fill and separators */
  ```
- **A column of controls shares one width.** When a toolbar wraps on a phone, each control spans the row, or they split it in equal parts. One that keeps its own width beside full-width neighbours looks forgotten.

To find boxes whose children sit closer to the edge than to each other, paste this in the console. A box that ends on a ghost button can show up with a small padding on that side: the button's own padding finishes the inset, as at the edge of the page.

```js
for (const el of document.querySelectorAll("body *")) {
  const s = getComputedStyle(el);
  const drawn = s.backgroundColor !== "rgba(0, 0, 0, 0)" || s.boxShadow !== "none" || parseFloat(s.borderTopWidth) > 0;
  if (!drawn || !/flex|grid/.test(s.display) || el.children.length < 2) continue;
  const row = s.display.includes("flex") && s.flexDirection.startsWith("row");
  const column = s.display.includes("flex") && !row;
  // each gap against the padding on its own axis: a one-line control has little padding above and below
  const across = column ? 0 : parseFloat(s.columnGap) || 0, down = row ? 0 : parseFloat(s.rowGap) || 0;
  const sides = [[across, s.paddingLeft], [across, s.paddingRight], [down, s.paddingTop], [down, s.paddingBottom]];
  for (const [gap, pad] of sides) if (parseFloat(pad) > 0 && parseFloat(pad) < gap) console.log("padding under the gap", el, pad, gap);
}
```

### A line belongs to a container

Rows that belong together (settings, the facts of a record, a list of shortcuts) go in one container: a filled, rounded group with its label above it, as in Apple's grouped lists. A separator only divides two rows inside that container, and it runs from one of its edges to the other. Nothing comes after the last row: the container's edge ends the group. A line that stops short of its container, closes a list or floats between two blocks groups nothing, and reads as noise.

```html
<h3 class="group-label">Notifications</h3>
<dl class="group">
  <div><dt>Invoice paid</dt><dd>Email</dd></div>
  <div><dt>Reminder sent</dt><dd>Off</dd></div>
</dl>
```

```css
.group { --group-bg: var(--muted); margin: 0; padding: 0; border-radius: 14px; background: var(--group-bg); list-style: none; }
.group > * { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 44px; margin: 0; padding: 8px 16px; }
.group > * + *::before { content: ""; position: absolute; inset: 0 0 auto; height: 1px; background: color-mix(in oklab, var(--foreground) 13%, var(--group-bg)); }
.group dd { margin: 0; text-align: end; }
.group-label { display: block; margin: 0 0 8px; padding-inline: 16px; font-size: 0.8125rem; font-weight: 500; color: var(--muted-foreground); }
```

- The group's fill sits one step off the surface it lies on: `--muted` on a card or a dialog (a light grey on white, a lighter grey on dark), and `--group-bg: var(--card)` on the page itself, white rows on a grey page as in iOS Settings. Labels on it still need 4.5:1.
- The separator is mixed from the group's own fill, so it shows in both themes. A shared `--border` vanishes on a dark group.
- The label sits outside, above, with the rows' own inset, so it lines up with their text.
- A table inside a card follows the same rule: lines between rows reach the card's edges, and the last row has none.

## Hierarchy

Before making something louder, make its neighbours quieter. Change one or two of size, weight and colour, rarely all three. One primary button per view: two primaries means none.

Cap reading text near 65 characters (`max-width: 65ch`). Tighten letter-spacing slightly on large headings; loosen it slightly on small all-caps labels.

---

## Mobile

```css
/* 100vh is taller than the visible area on mobile browsers */
.screen { min-height: 100vh; min-height: 100dvh; }

/* Notch and home indicator. env() is 0 unless the viewport meta
   has viewport-fit=cover */
.bottom-bar { padding-bottom: max(16px, env(safe-area-inset-bottom)); }

/* Scrolling a sheet to its end must not scroll the page behind.
   contain keeps the bounce at the edge; none would remove it */
.sheet { overflow-y: auto; overscroll-behavior: contain; }

/* Removes double-tap-to-zoom handling on controls, keeps pinch zoom */
button, a { touch-action: manipulation; }
```

### On-screen keyboard

By default the keyboard can cover a bottom-anchored input. Ask the browser to shrink the layout instead, keeping the usual values in the same tag:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, interactive-widget=resizes-content">
```

Support varies, Safari on iOS in particular, so test chat inputs and bottom bars on a real iPhone. The fallback is to follow `window.visualViewport` (`resize` event, `height`, `offsetTop`).

### Page borders that survive overscroll

A frame drawn with borders on `body` slides away when the page rubber-bands. Draw it on a fixed pseudo-element, which stays with the window:

```css
body::before {
  content: "";
  position: fixed; inset: 0;
  z-index: var(--z-sticky);
  border-inline: 1px solid var(--border);
  pointer-events: none;
}
```

### Touch details

- Anything revealed on hover needs another route on touch. Gate with `@media (hover: hover)` and show it by default otherwise.
- Never set `user-scalable=no` or `maximum-scale=1`.
- Horizontal lists: let the last visible item be cut in half. That is what tells people it scrolls.
- Use container queries when a component lives in both a sidebar and a main column: its width matters, not the window's.

---

## Other Languages and Directions

- Use logical properties: `margin-inline-start`, `padding-inline`, `inset-inline-end`, `text-align: start`. Arabic and Hebrew then mirror without a second stylesheet.
- Mirror icons that point along the reading direction (back, next, send). Leave clocks, media controls, logos and ticks as they are.
- Let labels grow by a third, and wrap or stack before truncating.
- Set `lang` on the page, and on passages in another language: it drives hyphenation, quotes and the voice of screen readers.
- User content can be in any direction: `dir="auto"` on inputs and messages.

---

## Stacking

Escalating z-index (`50`, `999`, `99999`) is a symptom. Usually two elements sit in different stacking contexts and no number can win.

```css
:root {
  --z-sticky: 10;
  --z-dropdown: 20;
  --z-overlay: 30;
  --z-toast: 40;
}
/* Keep a component's internal z-indexes from leaking out */
.card { isolation: isolate; }
```

Render overlays in a portal or the browser's top layer (`<dialog>`, `popover`), where `overflow: hidden` and parents' stacking contexts can't reach them.

`transform`, `filter`, `opacity` below 1 and `will-change` each create a stacking context. If a dropdown went under its neighbour after you added an animation, that is why.

---

## Colour and Dark Mode

**Semantic tokens.** Components use `--card`, `--muted-foreground`, `--border` (shadcn's names, [color.md](color.md#names-that-describe-a-job)); never raw palette values. Dark mode then becomes one set of reassignments instead of a `dark:` hunt.

**Dark is not inverted light:**

| Aspect | Light | Dark |
| --- | --- | --- |
| Elevation | Shadow | Lighter surface: higher is lighter |
| Base | White or near-white | Very dark grey; pure black makes text smear on OLED scroll |
| Body text | Near-black | Off-white; pure white glares |
| Accents | Saturated | Slightly lighter, less saturated |

```css
/* Native scrollbars, inputs and date pickers follow the theme; "system" follows the OS */
:root { color-scheme: light dark; }
:root[data-color-scheme="light"] { color-scheme: light; }
:root[data-color-scheme="dark"] { color-scheme: dark; }
:root { --card: light-dark(#fff, #18181b); } /* each token once, both themes */
```

- Apply the saved theme before first paint, or users get a white flash. With UI SDK, `createColorScheme({ storage: createLocalStorage("color-scheme"), global: true })` from `@ui-sdk/core`, passed to `Preferences`, does it: rendered on the server, it adds the script that sets `data-color-scheme` before paint. It also follows the system while the choice is "system", keeps tabs in step, and says which scheme is showing (`resolved`), for the sun or moon icon. Don't write your own storage, `matchMedia` listener or `storage` event beside it.
- A static page has no server to render that script. Generate it once with `preferencesScript([colorScheme])` from `@ui-sdk/core`, for a scheme created with the same options, and paste the output into a classic script in `<head>`. It ends with a call: put a semicolon after it before your own code, or the next `(` calls its result and nothing after it runs.
- A theme written for shadcn keeps its dark values under `.dark`. Set the class before paint from the attribute the script wrote, then let the colour scheme keep it in step:

  ```js
  // in <head>, after the pasted script
  ;(() => {
    const root = document.documentElement, scheme = root.dataset.colorScheme;
    root.classList.toggle("dark", scheme === "dark" || (scheme === "system" && matchMedia("(prefers-color-scheme: dark)").matches));
  })();
  ```
  ```js
  // once UI SDK loads
  colorScheme.subscribe(({ resolved }) => {
    if (resolved !== "unknown") document.documentElement.classList.toggle("dark", resolved === "dark");
  });
  ```

- Switch the theme with transitions off. Otherwise every element fades at its own speed, and for a moment the page is half light, half dark:

```css
.theme-switching *, .theme-switching *::before, .theme-switching *::after { transition: none !important; }
```
```js
function setScheme(next) { // "light" | "dark" | "system"
  const root = document.documentElement;
  root.classList.add("theme-switching");
  colorScheme.set(next); // UI SDK writes the attribute at once; by hand: root.dataset.colorScheme = next
  getComputedStyle(root).color; // apply the new colours now, while transitions are off
  root.classList.remove("theme-switching");
}
```

  Both details matter. Removed without the `getComputedStyle` line, the class never takes effect and everything still fades. Without the pseudo-elements, borders and icons drawn with `::before` keep fading after the rest has switched. A deliberate, uniform switch is the other option: one crossfade of the whole page with `document.startViewTransition(() => setScheme(next))`.
- Contrast: 4.5:1 for text, 3:1 for large text and for a control's boundary when it is what shows the control is there ([surfaces.md](surfaces.md#a-fields-edge)). Check placeholder and muted text first; they fail most often.
- Colour never carries meaning alone. Add an icon, a label or a shape.

**Check both themes** for every change, not just the one you are working in.

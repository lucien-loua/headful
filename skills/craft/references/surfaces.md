# Surfaces

Corners, depth, optical corrections, pictures, and targets big enough to hit.

## Radius Grows With Size

One radius everywhere looks right on cards and wrong at both ends: on a small tag it reads as round, on a large dialog as sharp. The same softness needs a larger radius on a larger box. Keep a small scale of tokens and pick by size. With shadcn's names, one `--radius` sets the base and the steps are computed from it, so a theme that changes `--radius` moves them all:

```css
:root {
  --radius: 1rem;                          /* 16px: cards, inputs, menus */
  --radius-sm: calc(var(--radius) - 4px);  /* 12px: buttons, tags, chips */
  --radius-2xl: calc(var(--radius) + 8px); /* 24px: dialogs, sheets, panels */
}
```

- Those values give a soft, rounded product. A sharper one lowers `--radius` (8px gives 4, 8 and 16). The steps matter more than the numbers.
- A radius above half the box's height turns it into a pill. Choose a pill on purpose (`border-radius: 999px`) rather than reaching it by accident on a short button.
- In a project with one radius token, don't introduce the scale inside one component: propose it in the reply, with the three values.
- Nested boxes still follow the rule below: the outer one takes its size's radius, the inner one is computed from it.

## Corners Inside Corners

Put a rounded box in another one with the same radius and the gap swells at the corners: with 16px on both and 8px between them, it looks wider on the diagonal than along the sides. Two curves run parallel only when they share a centre, so the inner radius is the outer one minus the gap. Go from the outside in, and let CSS do the subtraction, so that it survives a change of padding:

```css
.dialog { --r: 32px; --p: 16px; padding: var(--p); border-radius: var(--r); }
.dialog > .panel { --r-panel: max(4px, var(--r) - var(--p)); --p-panel: 8px; padding: var(--p-panel); border-radius: var(--r-panel); } /* 16px */
.dialog > .panel > .chip { border-radius: max(4px, var(--r-panel) - var(--p-panel)); } /* 8px */
```

- The outer box takes its size's radius, the same as its neighbours in the project; the inner ones are computed.
- Boxes on the same level share one radius: the buttons and inputs of one panel don't each get their own.
- Never below 4px: smaller reads as a mistake. If the sum falls under it, the outer radius is too small for that padding.
- Pills and circles stay fully round, whatever surrounds them.
- A border is part of the gap: 8px of padding and a 1px border make 9px.
- Keep paddings, gaps and radii on a 4px grid, and the subtractions land on it too.
- Past about 24px of gap the eye no longer links the two curves, so use the normal scale for both.

On an existing screen, change the radius tokens rather than values in components, and finish with the list of what changed, one line per element: `dialog button: 16px → 8px`.

### What sits in a corner

A button in a card's corner, a dialog's close button, the action in a card's footer: the same nesting holds, so it sits as far from the top or bottom as from the side. Put it beside a title with two lines of explanation and you can't also centre the title on it: a 40px button 16px from the top pushes a 22px title line about 9px lower than its 16px from the side, and the card looks heavy at the top. Keep the row one line tall instead, title and action centred on each other, and put the explanation under the card, as grouped lists do. A footer bar is the same corner: the button keeps one distance to the line above it, the side and the bottom.

```css
.setting-card { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 16px; padding: 16px; }
.group-note { margin: 8px 0 0; padding-inline: 16px; font-size: 0.8125rem; color: var(--muted-foreground); text-wrap: pretty; }
.card-foot { display: flex; justify-content: flex-end; gap: 8px; padding: 16px; border-top: 1px solid var(--border); }
```

A description that belongs inside the card can stay under the title, as long as it fits one line beside the action: title and one line of description make about the button's height, so centring them still lands the button in the corner. Wrap the two in one block and let flexbox decide: a flex item's starting width is its text on one line, so the action drops under the text before the description would wrap beside it. Under the text, it sits in the bottom corner, with the same inset at the bottom as at the side. A description written longer than one line therefore always puts the action under it:

```css
.setting-card > .text { display: grid; gap: 2px; }
.setting-card > .text small { font-size: 0.8125rem; line-height: 1.4; color: var(--muted-foreground); }
```

A small button in a slim bar, such as a banner or a field with its button inside, sits closer to the edges: the same inset on every side it touches, and the bar's corners are the button's plus that inset, so the two curves run side by side. The text beside it keeps its usual 16px from the side. The text starts at its one-line width, as above, so the button drops under it before the text wraps beside it, and `margin-inline-start: auto` sends it to the bottom corner, at the same inset:

```css
.banner { display: flex; flex-wrap: wrap; align-items: center; gap: 0 8px; padding: 8px; border-radius: calc(10px + 8px); }
.banner p { flex: 1 1 auto; margin: 0; padding: 6px 8px; } /* starts at its one-line width, 8 + 8 = 16px from the side */
.banner button { min-height: 32px; border-radius: 10px; margin-inline-start: auto; }
```

A switch, a radio or a checkbox that ends a row of a grouped list follows the same rule: as far from the top as from the side, the row's inset. Align the row to the start rather than centring it, so a description under the label grows the row downwards and leaves the control in its corner, and centre the label's first line on the control. A radio is shorter than a line of text: the row gives the difference back from its padding and the control takes it as a margin, so every offset stays positive (WebKit lays out a negative margin in a flex row too tall):

```css
@property --row-line { syntax: "<length>"; inherits: true; initial-value: 0px; }
.row:has(> .switch:last-child) { --control: 24px; }
.row:has(> :is(.radio, .checkbox):last-child) { --control: 18px; }
.row:has(> :is(.switch, .radio, .checkbox):last-child) {
  --row-line: 1lh; /* the row's line height, as a length its children can use */
  --taller-line: max(0px, (var(--row-line) - var(--control)) / 2);
  display: flex; align-items: start; justify-content: space-between; gap: 16px;
  padding: calc(16px - var(--taller-line)) 16px;
}
.row:has(> :is(.switch, .radio, .checkbox):last-child) > :last-child { flex: none; margin-block: var(--taller-line); }
.row:has(> :is(.switch, .radio, .checkbox):last-child) > :not(:last-child) { margin-block: max(0px, (var(--control) - var(--row-line)) / 2); }
```

Point the card at the note with `aria-describedby`, so a screen reader still hears it with the action. When the row is too narrow for both, the action wraps under the title and keeps the card's inset. Check it in the browser: the action's distance to each edge it touches is the same number.

## Continuous Corners

A `border-radius` is a piece of circle: the edge goes from straight to curved at once, and on a large radius the eye feels the join. A continuous corner eases into the curve, like the icons and cards of iOS. Add it on top of the radius:

```css
@supports (corner-shape: superellipse(1.25)) {
  *, ::before, ::after { corner-shape: superellipse(1.25); }
  .pill, .avatar { corner-shape: round; } /* everything fully round: pills, circles, switches, radios, dots */
}
```

- Chrome and Edge draw it from version 139. Safari 27.0 skips the block and keeps the plain radius, and so does Firefox; the next WebKit already draws it, so check the look there too. Nothing else changes: shadows, outlines, clipping and the sums above follow the shape.
- Name the pseudo-elements: the property isn't inherited, so a highlight drawn with `::before` would keep the old corner inside the new one.
- List every fully round element of the project in the second rule, or pills come out with blunt ends.
- `1` is the circle and `2` the full squircle. Past 1.5 a card starts to look square at the same radius.
- It shows from about 16px of radius up. Below, nobody sees it.

---

## Depth

A solid grey border has one colour for every background, so it looks muddy on some and vanishes on others. Transparent shadows darken whatever is behind them. Stack a hairline for the edge, a tight shadow for contact, and a soft one for height:

```css
:root {
  --edge: rgb(0 0 0 / 9%);
  --shadow-sm:
    0 0 0 var(--hairline) var(--edge),
    0 1px 1px rgb(0 0 0 / 4%),
    0 3px 6px -2px rgb(0 0 0 / 8%);
}
.dark { --edge: rgb(255 255 255 / 11%); --shadow-sm: 0 0 0 var(--hairline) var(--edge); } /* black shadows don't show here */

.tile { box-shadow: var(--shadow-sm); }
```

To answer hover on a clickable tile, change the fill or darken the edge a little, over about 150ms. Don't make it leap.

### Hairlines

A line is one pixel of the screen: never two, never a blurred half. On a 2x screen that is 0.5px, on a 3x phone a third of a pixel, and 1px only on a 1x screen. One token gives the width, and every line uses it: edges, dividers, table cells, a sticky bar's line, a field's edge.

```css
:root { --hairline: 1px; }
@media (min-resolution: 2dppx) { :root { --hairline: 0.5px; } }
@media (min-resolution: 3dppx) { :root { --hairline: calc(1px / 3); } }

.divider { height: 1px; box-shadow: inset 0 var(--hairline) var(--border); } /* a line inside a container */
tr + tr > td { box-shadow: inset 0 var(--hairline) var(--border); }         /* a row's line, drawn by the row below */
.bar { box-shadow: inset 0 calc(-1 * var(--hairline)) var(--border); }      /* a sticky bar's edge */
```

- Draw it with `box-shadow`, never with `border`, `outline` or `height`. Chromium rounds a border, an outline and the height of a box up to 1px, so a 0.5px border is 2 pixels of a 2x screen and 3 of a phone. WebKit draws them as written, so the bug only shows in Chrome. A shadow is drawn as written in both, outside (`0 0 0 var(--hairline)`) or inside (`inset 0 var(--hairline)`).
- Between rows, the line belongs to the row below, at its top. A row's height is rarely a whole number of screen pixels, and Safari on iOS rounds the next row's opaque background out to them: it paints over the last third of a pixel of the row above, so a line at the bottom of a cell is gone. The row below paints later, so its line stays. A divider between list rows is the same: `* + *::before`, never `::after` on the row above.
- A thinner line reads lighter. Moving a 1px ring to a hairline, darken it a little (7% to 9% black) so it reads as well.
- Some widths are drawings, not lines, and keep theirs: a focus ring (2px), the stroke of a checkbox or a radio (1.5px), a dashed tear line.
- A shadow vanishes in forced colours, where Windows draws its own palette. Give anything whose edge carries meaning a real border there: `@media (forced-colors: active) { .card { border: 1px solid CanvasText; } }`.

### A field's edge

A field drawn with its own darker border reads as a different material from the cards around it. Set it into its surface instead, as iOS and macOS do: the same edge as the card, a see-through fill that works on any surface, and an edge that takes a colour only when it says something.

```css
.input, .select-trigger {
  /* Declared on the field, not on :root, so a field in a dark section takes that section's colours */
  --field-line: var(--hairline);
  --field-edge: var(--edge);
  border: 0;
  background: color-mix(in oklab, var(--foreground) 4.5%, transparent);
  box-shadow: 0 0 0 var(--field-line) var(--field-edge);
  transition: box-shadow 150ms ease;
}
@media (prefers-contrast: more) { .input, .select-trigger { --field-line: 1px; --field-edge: var(--input); } } /* 3:1 */
@media (hover: hover) and (pointer: fine) and (prefers-contrast: no-preference) { /* never lighter than the 3:1 edge */
  .input:hover:not(:focus, :disabled), .select-trigger:hover:not([data-open]) { --field-edge: color-mix(in oklab, var(--foreground) 24%, transparent); }
}
.input:focus-visible { outline: 2px solid var(--ring); outline-offset: 0; --field-edge: var(--primary); } /* one ring, against the field */
.select-trigger[data-open] { --field-edge: var(--primary); }
[data-invalid] .input { --field-edge: var(--destructive); }
@media (forced-colors: active) { .input, .select-trigger { border: 1px solid CanvasText; } }
```

- This edge is under 3:1, so the field needs something else that shows it is there: a visible label above it, or an icon or text inside it, like a search field's magnifier or a select's value. WCAG 1.4.11 asks for 3:1 from the boundary only when nothing else shows the control. Its own failing example is a field with no label and a faint border. A field with nothing else to find it by keeps a 3:1 edge (`--input`).
- With Increase Contrast on (`prefers-contrast: more`), every field's edge is `--input` at 3:1 and 1px.
- An `outline-offset` of 0 puts the focus ring against the field. With a gap, the coloured edge, the gap and the ring read as two borders.
- The fill is see-through, so the same field works on a card, in a dialog and on the page. Keep it on focus: the ring and the edge already say where focus is.

Borders are still right where a line is a line and not an edge: dividers and table cells. Draw them as hairlines too. A divider sits inside a container and reaches both its edges ([layout-and-theme.md](layout-and-theme.md#a-line-belongs-to-a-container)). In a dense table, an elevation shadow on every cell is only noise: a cell gets its line and nothing more.

### A shadow that stays on the ground

For a rare moment that deserves emphasis (a notification flying away, a card picked up, something landing), separate the object from its shadow. The object rises; the shadow stays on the surface and shrinks, blurs and fades with the distance. A `box-shadow` can't do that, because it travels with its box. Draw the shadow as its own element under the object:

```html
<div class="lift">
  <div class="ground-shadow" aria-hidden="true"></div>
  <div class="card">…</div>
</div>
```

```css
.lift { position: relative; }
.ground-shadow {
  position: absolute; inset: auto 8% -10px; height: 20px;
  background: radial-gradient(closest-side, rgb(0 0 0 / 0.35), transparent);
}
```

```js
// One timing for both, so the shadow follows the height exactly
const rise = { duration: 600, easing: "cubic-bezier(0.64, 0, 0.78, 0)", fill: "forwards" }; // speeds up as it leaves
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

card.animate(still ? { opacity: [1, 0] } : { translate: ["0 0", "0 -160px"] }, rise);
shadow.animate({ opacity: [1, 0], scale: ["1", "0.35 1"], filter: ["blur(0px)", "blur(6px)"] }, rise);
```

- Landing is the same pair played backwards (`animation.reverse()`), where the ease-in becomes an ease-out: the shadow darkens and tightens as the object arrives, which sells the contact.
- Keep it for one or two moments in a product. On every card it turns into a gimmick, and the static `--popover` shadow above stays the default.
- In dark themes the ground shadow is nearly invisible: let the object's own edge carry the depth there.


---

## Centred by Eye

Centring measures the box. The eye weighs the shape inside it.

- **Label with an icon.** The icon's side looks emptier, because icons carry their own blank margin. Take about 2px off the padding there: 14px beside the icon if the text side has 16px.

  ```css
  .button { display: inline-flex; align-items: center; gap: 6px; padding-inline: 16px; }
  .button:has(> svg:last-child) { padding-inline-end: 14px; }
  ```

  Not when the icon is alone. That `:has()` rule outranks a plain `.icon-button { padding: 0 }` and pushes the icon 14px off centre: match its weight.

  ```css
  .button.icon-button, .button.icon-button:has(> svg) { justify-content: center; width: 40px; padding: 0; }
  ```

- **Play triangle.** Its mass sits on the left, so move it right by about a twelfth of its width: 2px for a 24px icon.
- **Arrows, stars, carets.** Correct the path inside the SVG if you own it, so that every use is fixed at once. Otherwise nudge the icon by 1px and say why in a comment.

Squint at it, or blur a screenshot. If it leans, it is off.

---

## Icons

- **One family.** Mixed sets show at once: different stroke widths, corners and grids. If you must add one, redraw it to match.
- **Stroke follows text weight.** 1.5px sits well beside regular text, 2px beside semibold. Scaling an icon scales its stroke, so pick the size it was drawn for (16, 20, 24).
- **`currentColor`**, so that hover, disabled and dark mode come for free.
- **Label what is not universal.** Search, close and play can stand alone. Most others need a word beside them, and a tooltip doesn't help on touch.
- Outline for idle and filled for selected is a clear pair. Don't mix them for any other reason.

---

## Pictures

A photo with a white sky dissolves into a white page. A hairline drawn on top of its edge holds it:

```css
img.media {
  outline: 1px solid rgb(0 0 0 / 10%);
  outline-offset: -1px; /* inside the picture, so no gap and no layout change */
}
.dark img.media { outline-color: rgb(255 255 255 / 10%); }
```

Use plain black or plain white. A grey from the palette carries a tint, and over a photo that tint looks like dirt. Leave out logos and transparent PNGs: they have no rectangle to outline.

The outline is 1px in Chromium, whatever width it is given ([Hairlines](#hairlines)), and an inset shadow on an `<img>` paints under the picture. For a hairline on a picture, draw it over the picture from its frame:

```css
.frame { position: relative; border-radius: 12px; overflow: clip; }
.frame::after {
  content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  box-shadow: inset 0 0 0 var(--hairline) rgb(0 0 0 / 10%);
}
.dark .frame::after { box-shadow: inset 0 0 0 var(--hairline) rgb(255 255 255 / 10%); }
```

---

## Targets

A 16px icon can look small and still be easy to hit. Aim for 40px in each direction, 44px for thumbs. (WCAG 2.2 asks for 24px at level AA and 44px at AAA.) Grow the target, not the drawing:

```css
.icon-button { position: relative; }
.icon-button::before {
  content: "";
  position: absolute;
  inset: calc((100% - 40px) / 2); /* negative when the button is smaller than 40px */
}
```

In a tight row, neighbouring targets end up covering each other and people press the wrong one. Add space between the buttons, or settle for smaller targets that just touch.

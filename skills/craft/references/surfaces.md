# Surfaces

Corners, depth, optical corrections, pictures, and targets big enough to hit.

## Radius Grows With Size

One radius everywhere looks right on cards and wrong at both ends: on a small tag it reads as round, on a large dialog as sharp. The same softness needs a larger radius on a larger box. Keep a small scale of tokens and pick by size:

```css
:root {
  --radius-xs: 12px; /* buttons, tags, chips */
  --radius-s: 16px;  /* cards, inputs, menus */
  --radius-m: 24px;  /* dialogs, sheets, panels */
}
```

- Those values give a soft, rounded product. A sharper one keeps the ratios and halves them (6, 8, 12). The steps matter more than the numbers.
- A radius above half the box's height turns it into a pill. Choose a pill on purpose (`border-radius: 999px`) rather than reaching it by accident on a short button.
- In a project with one radius token, don't introduce the scale inside one component: propose it in the reply, with the three values.
- Nested boxes still follow the rule below: the outer one takes its size's radius, the inner one is computed from it.

## Corners Inside Corners

Put a rounded box in another one with the same radius and the gap swells at the corners. The curves run parallel only when the outer radius is the inner one plus the gap. Let CSS do the sum, so that it survives a change of padding:

```css
.frame {
  --gap: 6px;
  --inner: 10px;
  padding: var(--gap);
  border-radius: calc(var(--inner) + var(--gap));
}
.frame > * { border-radius: var(--inner); }
```

- In a project with one card radius, the outer box keeps it, so that it matches its neighbours. Subtract the gap to get the inner one. At zero or below, use square corners inside, or drop the inner box.
- A border is part of the gap: 8px of padding and a 1px border make 9px.
- Past about 24px of gap the eye no longer links the two curves, so use the normal scale for both.

---

## Depth

A solid grey border has one colour for every background, so it looks muddy on some and vanishes on others. Transparent shadows darken whatever is behind them. Stack a hairline for the edge, a tight shadow for contact, and a soft one for height:

```css
:root {
  --edge: 7%;
  --raised:
    0 0 0 1px rgb(0 0 0 / var(--edge)),
    0 1px 1px rgb(0 0 0 / 4%),
    0 3px 6px -2px rgb(0 0 0 / 8%);
}
.dark { --raised: 0 0 0 1px rgb(255 255 255 / 10%); } /* black shadows don't show here */

.tile { box-shadow: var(--raised); }
```

To answer hover on a clickable tile, change the fill or darken the edge a little, over about 150ms. Don't make it leap.

Borders are still right where a line is a line and not an edge: dividers, table cells, and form fields, whose outline must stay visible at 3:1 contrast. In a dense table, a shadow on every cell is only noise.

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
- Keep it for one or two moments in a product. On every card it turns into a gimmick, and the static `--raised` shadow above stays the default.
- In dark themes the ground shadow is nearly invisible: let the object's own edge carry the depth there.


---

## Centred by Eye

Centring measures the box. The eye weighs the shape inside it.

- **Label with an icon.** The icon's side looks emptier, because icons carry their own blank margin. Take about 2px off the padding there: 14px beside the icon if the text side has 16px.

  ```css
  .button { display: inline-flex; align-items: center; gap: 6px; padding-inline: 16px; }
  .button:has(> svg:last-child) { padding-inline-end: 14px; }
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

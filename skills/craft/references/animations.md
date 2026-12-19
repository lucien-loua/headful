# Animations

How things arrive, leave, swap, answer a press and change place.

## Transition or Keyframes?

Click a toggle twice, fast. A transition turns around from wherever it is. A keyframe animation jumps back to its first frame, and people see the jump. So anything a person can reverse gets a transition, and keyframes are for what plays through once: an entrance, a shake, a spinner.

```css
.details-arrow { transition: rotate 180ms var(--ease-out); }
[aria-expanded="true"] > .details-arrow { rotate: 90deg; }
```

---

## Page Entrances

Only for moments people rarely see: a landing hero, an onboarding step, a first empty state. Menus and lists opened all day arrive as one piece, because a cascade makes people wait for the last item.

Let two to four blocks follow one another in reading order, 30–100ms apart:

```css
@keyframes rise {
  from { opacity: 0; translate: 0 10px; filter: blur(3px); }
}
.entrance > * {
  animation: rise 420ms cubic-bezier(0.23, 1, 0.32, 1) backwards;
  animation-delay: calc(var(--order, 0) * 70ms); /* style="--order: 1" */
}
@media (prefers-reduced-motion: reduce) {
  .entrance > * { animation: none; }
}
```

With only a `from` step and `backwards`, the element's normal style is the visible one: if the animation never runs, the content is still there. Buttons must work from the first frame.

### A grid revealed for the first time

A gallery or a dashboard that appears all at once reads as a flash. Give each card a small delay instead, counted from the centre outwards so the reveal opens like a fan, and add a tiny swing for character:

```css
@keyframes card-in {
  from { opacity: 0; translate: 0 12px; rotate: -2deg; }
}
.grid > * {
  animation: card-in 400ms var(--ease-out) backwards;
  animation-delay: calc(min(var(--from-centre, 0), 8) * 50ms); /* the last card starts by 400ms */
}
@media (prefers-reduced-motion: reduce) {
  .grid > * { animation-name: fade-in; }
}
@keyframes fade-in { from { opacity: 0; } }
```

Set `--from-centre` on each card, its distance from the middle: `Math.abs(i - (count - 1) / 2)` in the template (`:style="{ '--from-centre': … }"` in Vue, `style={{ '--from-centre': … }}` in React). Use `i` alone to reveal in reading order.

- First reveal only. Filtering, sorting or paging the same grid updates at once, or people wait for the cascade every time.
- Cap the total: past about eight steps the last card arrives too late, which the `min()` prevents.
- The swing is optional and only a couple of degrees. Leave it out of serious products (banking, health, admin tables).
- A project that already uses Motion gets the same with `stagger(0.05, { from: "center" })`; don't add Motion for this.

### The card first, then what is inside

Sliding in one container holding everything looks like a single layer moving. Let each card arrive on its own, then let its content settle a beat later. The eye reads the structure: card, then title, then details.

```css
@keyframes slide-in { from { opacity: 0; translate: 24px 0; } }
.cards > * {
  animation: slide-in 500ms var(--ease-out) backwards;
  animation-delay: calc(var(--i, 0) * 60ms); /* style="--i: 0, 1, 2…" on each card */
}
.cards > * > * { /* the card's own children: inherits --i, adds its place inside the card */
  animation: fade-in 300ms var(--ease-out) backwards;
  animation-delay: calc(var(--i, 0) * 60ms + 120ms + var(--j, 0) * 40ms);
}
@keyframes fade-in { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .cards > * { animation-name: fade-in; }
  .cards > * > * { animation: none; }
}
```

- The content only fades: it travels with its card, a second movement would look like it is sliding inside it.
- Keep the whole thing under about 700ms. With four cards and three lines each, the last line above starts at 380ms. Long delays per line (150ms or more) make people wait to read.
- Same rule as every entrance: first appearance only, never on each update. In right-to-left layouts, start from `-24px`.

---

## Expanding and Collapsing

`height: auto` can't be transitioned, and it is behind most ugly expand animations: the panel jumps, or a `max-height: 1000px` hack makes the timing wrong because the curve runs over a height that isn't there.

- **UI SDK's `Collapsible` and `Accordion`** measure the content and expose it: transition `height: var(--collapsible-panel-height)` (or `--accordion-panel-height`) between `[data-starting-style]` / `[data-ending-style]` and open ([app-ui.md](app-ui.md)).
- **By hand, animate a grid row** from `0fr` to `1fr`. It works in every current browser and follows the real height:

```css
.expand {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 220ms var(--ease-out);
}
.expand[data-open] { grid-template-rows: 1fr; }
.expand > .inner { overflow: hidden; min-height: 0; } /* lets the row shrink to 0 */
```

Set `inert` on the closed panel, or Tab still reaches the links inside. `interpolate-size: allow-keywords` animates `height: auto` directly, but only in Chromium so far ([modern-css.md](modern-css.md)).

---

## Leaving

Someone who closes a thing is already thinking about the next one. Take about half the time of the entrance, and move a few pixels towards where it went instead of its whole height.

### UI SDK parts

Popups, dialogs, drawers, tab panels, collapsibles and accordions stay in the page until their exit has finished, and mark it: `data-starting-style` on the first frame, `data-ending-style` while leaving. Style those two states and nothing else; recipes in [ui-sdk.md](ui-sdk.md#motion-recipes). Heights and widths come measured: `--collapsible-panel-height`, `--accordion-panel-height`, `--collapsible-panel-width`. Sizes on a toast stack come as variables too. No `@starting-style`, no `allow-discrete`, no script.

### With CSS only

`allow-discrete` keeps the element displayed until the exit finishes. Good for popovers, dialogs and anything toggled rather than unmounted:

```css
.menu {
  display: none;
  opacity: 0;
  scale: 0.98;
  transform-origin: top right; /* the corner next to the button */
  transition: opacity 120ms var(--ease-out), scale 120ms var(--ease-out),
    display 120ms allow-discrete;
}
.menu[data-open] {
  display: block;
  opacity: 1;
  scale: 1;
  transition-duration: 180ms;
  @starting-style { opacity: 0; scale: 0.95; }
}
.menu[data-instant] { transition: none; } /* opened from the keyboard */
@media (prefers-reduced-motion: reduce) {
  .menu, .menu[data-open] { scale: 1; @starting-style { scale: 1; } }
}
```

A click made with the keyboard has `event.detail === 0`: use it to set `data-instant` before opening.

For `popover` and `<dialog>`, also add `overlay 120ms allow-discrete` so they stay in the top layer while leaving. Browsers without support simply skip the animation.

### When the element is removed from the page

This is for your own elements: a row deleted from a list, a card dismissed. Frameworks delete the node at once, so there is nothing left to animate. Use the framework's own hook if it has one (Vue `<Transition>`, Svelte `out:`, Angular `animate.leave`). Elsewhere, React included, animate first and change the state after:

```js
async function dismiss(el, remove) {
  el.inert = true; // no clicks while leaving
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  await el.animate(
    { opacity: 0, translate: still ? "0" : "0 -12px" },
    { duration: 150, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "forwards" }
  ).finished.catch(() => {}); // cancelled: still remove it
  remove();
}
```

---

## Swapping Icons

For a state that flips in place, such as play/pause, copy/copied or menu/close. Icons are small, so they need a bigger change than a panel does to be noticed: grow from a quarter of their size while a 4px blur clears, over 300ms, with no bounce.

Both icons stay in the DOM, stacked in one grid cell, so the swap is a plain transition and can be interrupted at any moment:

```css
.icon-swap { display: grid; place-items: center; }
.icon-swap > * {
  grid-area: 1 / 1;
  scale: 0.25; filter: blur(4px); opacity: 0;
  transition: opacity 300ms, scale 300ms, filter 300ms;
  transition-timing-function: cubic-bezier(0.2, 0, 0, 1);
}
.icon-swap > [data-active="true"] { scale: 1; filter: none; opacity: 1; }
@media (prefers-reduced-motion: reduce) {
  .icon-swap > * { scale: 1; filter: none; }
}
```

```html
<button type="button" aria-label="Play"> <!-- "Pause" while playing -->
  <span class="icon-swap" aria-hidden="true">
    <svg data-active="true">…</svg>  <!-- play -->
    <svg data-active="false">…</svg> <!-- pause -->
  </span>
</button>
```

Skip it for icons that don't change meaning. Navigation icons that move on every visit are only restless.

---

## Press

A button that gives a little under the finger confirms the click before the result arrives. Go to 96% of the size; below 95% it looks like a toy.

```css
.btn { transition: scale 140ms var(--ease-out), background-color 140ms ease; }
.btn:enabled:active { scale: 0.96; }
.btn[data-press="none"]:active { scale: 1; } /* steppers, dense toolbars */
@media (prefers-reduced-motion: reduce) { .btn:active { scale: 1; } }
```

The wider the element, the less it should shrink: 4% of a card is far more pixels than 4% of a button, so use about 0.98 there.

---

## Hover That Knows Where the Cursor Came From

A card that reveals a caption or actions on hover can bring them in from the side the cursor entered, and send them out the side it left. The card feels like a physical object rather than a switch.

```js
function edge(e, el) { // the side nearest the pointer, which is the side it crossed
  const r = el.getBoundingClientRect();
  const d = { top: e.clientY - r.top, bottom: r.bottom - e.clientY, left: e.clientX - r.left, right: r.right - e.clientX };
  return Object.keys(d).reduce((a, b) => (d[a] <= d[b] ? a : b));
}
card.addEventListener("pointerenter", (e) => {
  if (e.pointerType !== "mouse") return;
  card.dataset.from = edge(e, card);
  card.toggleAttribute("data-parked", true); // move the hidden content to that side instantly
  card.getBoundingClientRect();              // commit it
  card.removeAttribute("data-parked");
  card.toggleAttribute("data-hover", true);  // then slide in from there
});
card.addEventListener("pointerleave", (e) => {
  if (e.pointerType !== "mouse") return;
  card.dataset.from = edge(e, card);         // leave through the side the cursor left
  card.removeAttribute("data-hover");
});
```

```css
.card .reveal {
  opacity: 0; translate: var(--from, 0 16px);
  transition: opacity 200ms var(--ease-out), translate 300ms var(--ease-out);
}
.card[data-from="top"] { --from: 0 -16px; }
.card[data-from="bottom"] { --from: 0 16px; }
.card[data-from="left"] { --from: -16px 0; }
.card[data-from="right"] { --from: 16px 0; }
.card[data-parked] .reveal { transition: none; }
.card:is([data-hover], :focus-within) .reveal { opacity: 1; translate: 0 0; }

@media (hover: none) { .card .reveal { opacity: 1; translate: 0 0; } } /* touch: always shown */
@media (prefers-reduced-motion: reduce) { .card .reveal { translate: 0 0; } } /* fade only */
```

- The state is an attribute set by the script, not `:hover`. With `:hover` the content would start from wherever it last left, not from the side the cursor just crossed.
- 16px is enough. The full width of the card turns a hint into a slideshow. The image may drift a few pixels the same way for depth; keep it under half the content's distance.
- Keyboard focus shows the same content without a direction, and touch shows it all the time. Hover is a preview: anything people need lives somewhere they can reach without it.
- In Vue or React, attach the two listeners to the card's element; Motion users can feed the same `edge()` result into their variants.

## Skip Animation on Page Load

Toggles, tabs and icon swaps should appear already settled on first render. CSS transitions do this by default: they only run when a value *changes*. Two things break it:

- **`@starting-style` or a keyframe animation** on an element that is already open at load. Keep those for elements that appear after an action.
- **State restored after hydration** (theme, open sidebar, saved tab). The server renders one value, the client corrects it, and the correction animates. Render the right value from a cookie, or set it in an inline script before first paint.

---

## Moving Between Layouts

When an element changes place in the layout (reorder, filter, expand), measure, change, then play the difference (FLIP):

```js
function flip(elements, change) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return change();
  const before = new Map(elements.map((el) => [el, el.getBoundingClientRect()]));
  change(); // must update the DOM before returning: flushSync in React, await nextTick() in Vue, flushSync in Svelte
  for (const [el, a] of before) {
    if (!el.isConnected) continue;
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    if (!dx && !dy) continue;
    el.animate(
      [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
      { duration: 220, easing: "cubic-bezier(0.77, 0, 0.175, 1)" }
    );
  }
}
```

For whole-view changes, use `document.startViewTransition(change)` when available and call `change()` directly otherwise; to carry a picture or a title from one view into the next, see [continuity.md](continuity.md).

### Cards that keep their identity

A reordered or relaid grid should look like it rearranges itself, not like it re-renders.

- **Key every item by a stable id** (`:key="card.id"`, `key={card.id}`, `{#each cards as card (card.id)}`), never by index. With index keys the framework reuses the wrong elements, and nothing travels.
- **Position only** (a reorder, a filter): the `flip()` above.
- **Position and size** (a grid that becomes a list, a card that grows): give each card a `view-transition-name` from its id and wrap the change in `document.startViewTransition`. The browser animates each card's position and size.
- **Text must not stretch.** A view transition resizes pictures of the old and new card, so any text inside grows and squashes like an image, and the two pictures keep their own proportions, so the card shows two mismatched layers. Let the box fill its group, and give the text its own name, drawn at its real size; it then travels with the card without scaling:

```css
.card { view-transition-class: card; } /* style="view-transition-name: card-42" on each */
.card .title { view-transition-class: card-text; width: fit-content; } /* and view-transition-name: card-42-title */
::view-transition-group(.card), ::view-transition-group(.card-text) {
  animation-duration: 400ms; animation-timing-function: var(--ease-out);
}
::view-transition-old(.card), ::view-transition-new(.card) { height: 100%; } /* one box, no double layer */
::view-transition-old(.card-text), ::view-transition-new(.card-text) {
  height: 100%; object-fit: none; object-position: left top; /* real size, never scaled */
}
```

  The same applies to any technique that animates size with `scale`: hand-written FLIP that scales, or Motion's `layout` (there, `layout="position"` on the text does what the named text does here). Scale is fine for a picture or a plain fill, never for a box holding words. Large corner radii stretch slightly with the box; past a doubling in size, animate the real `width` and `height` of a few cards instead.

- **A slight arc** reads as more physical than a straight line. Animate the two axes separately with slightly different curves; the path bends by about a tenth of the distance:

```js
// in flip(), instead of one transform animation
el.animate({ translate: [`${dx}px 0`, "0 0"] }, { duration: 500, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
el.animate({ translate: [`0 ${dy}px`, "0 0"] }, { duration: 500, easing: "cubic-bezier(0.33, 1, 0.68, 1)", composite: "add" });
```

  Keep the arc for a few large moves. Twenty cards all curving at once look like a swarm. For an object thrown somewhere, with a stronger curve and a lean, see [advanced.md](advanced.md#dragging).

---

### Moving an element without restarting it

`appendChild` and `insertBefore` take the element out of the page and put it back. Everything live in it starts over: an iframe reloads (a playing video, a map, an embedded editor), focus is lost, running CSS animations restart, an open popover closes. `moveBefore()` moves it in one step and keeps all of that:

```js
function move(el, parent, before = null) {
  if ("moveBefore" in parent) {
    try { return parent.moveBefore(el, before); } catch {} // throws if parent is not in the page
  }
  parent.insertBefore(el, before);
}
move(player, miniPlayerSlot); // the video keeps playing in the corner
```

- Typical moves: a video that shrinks into a corner player on scroll, a panel dragged between columns, a chat widget docked and undocked. Combine with `flip()` above to animate the move itself.
- Frameworks may still move nodes the old way when a keyed list reorders or a teleport/portal target changes; check by reordering once with a playing embed. If it reloads, keep the embed out of the reordered list and move it yourself through a ref, outside the framework's own rendering.
- Where `moveBefore` is missing, the fallback still moves it, with the restart. Put the embed's state in its URL (a video's start time) if losing it matters.

## Steps That Come From Somewhere

In a multi-step flow, a crossfade hides the structure. Slide along one axis instead: the next step arrives from the side it lives on, the previous one leaves towards the other, and going back reverses both.

```css
.steps { display: grid; }
.steps > * { grid-area: 1 / 1; } /* old and new overlap while they swap, so nothing jumps */

.step { transition: opacity 260ms var(--ease-out), translate 260ms var(--ease-out); }
.step.entering { opacity: 0; translate: calc(24px * var(--dir) * var(--flip, 1)) 0; } /* --dir: 1 Next, -1 Back */
.step.leaving { opacity: 0; translate: calc(-24px * var(--dir) * var(--flip, 1)) 0; transition-duration: 200ms; }

[dir="rtl"] .steps { --flip: -1; } /* right to left: the next step comes from the left */
@media (prefers-reduced-motion: reduce) { .step { translate: 0 !important; } }
```

- Set `--dir` on `.steps` before the step changes (1 for Next, -1 for Back). `.entering` and `.leaving` are the framework's transition classes: Vue `<Transition>` `*-enter-from` / `*-leave-to`, Svelte `in:` / `out:`, React with a small presence helper. With UI SDK `Tabs` as the step container, `data-activation-direction` already says which way, and panels carry `data-starting-style` / `data-ending-style` ([app-ui.md](app-ui.md)).
- 24px is enough. The whole width of the panel turns a hint into a carousel.
- Keep the step indicator and the buttons outside the moving part, so only the content travels.

# Scroll Bars

When the system shows its bars all the time (macOS set to "Always", a mouse plugged in, most Windows setups), each one takes about 15px from its scroll area and draws a grey track on every panel. The fix is not to restyle the browser's bar but to keep the browser's scrolling, hide only its bar, and draw a thin one on top that follows the system's setting. Then the bar can carry information: a capped thumb, a sticky bar for wide tables, search matches, landmarks.

**Contents**
- [Start From What Exists](#start-from-what-exists)
- [The Page Keeps Its Own Bar](#the-page-keeps-its-own-bar)
- [A Thin Bar on Top](#a-thin-bar-on-top): UI SDK's `ScrollArea`, values, menus
- [Follow the System Setting](#follow-the-system-setting)
- [Wide Content: a Bar That Stays in View](#wide-content-a-bar-that-stays-in-view)
- [Marks on the Track](#marks-on-the-track): search matches, landmarks, the current group
- [Everyone Else](#everyone-else): high contrast, touch, reduced motion, screen readers
- [Without UI SDK](#without-ui-sdk)
- [Check](#check)

## Start From What Exists

This is a change across a product, so diagnose before touching anything:

1. Find every scroll area: the page, sidebars, lists, chat or document views, tables and other wide content, menus, selects, popovers, dialogs, code blocks, text areas.
2. For each, note what it holds (long, grouped, searchable, wide) and what its bar looks like with the system set to show bars always, then only when scrolling.
3. Find existing bar styling (`::-webkit-scrollbar`, `scrollbar-width`, `scrollbar-color`, a scroll library), the colour tokens, dark mode, reduced motion and high contrast support.
4. Report one row per area: where, what shows now, what is wrong, which sections below apply. Ask which areas and which parts to change, and change only those.

Build the bar once, as a shared component, and use it where approved. Scrolling itself stays native: wheel, trackpad momentum, keyboard, touch, scroll anchoring and find-in-page keep working. Never move content with transforms to fake scrolling, and don't confuse this with list virtualisation ([data.md](data.md)).

## The Page Keeps Its Own Bar

The document's own scroll belongs to the browser: its bar is what people expect, and it already follows the system. Tint it at most:

```css
:root { scrollbar-color: color-mix(in oklch, currentColor 35%, transparent) transparent; }
```

Never style `::-webkit-scrollbar` itself: a bar styled that way takes width on macOS too, whatever the setting, and stops following it. The thin bar below is for areas inside the page: sidebars, panels, menus, chat views, tables.

## A Thin Bar on Top

UI SDK's `ScrollArea` keeps the browser doing the scrolling, hides only its bar, and draws one made of parts you style. It handles dragging the thumb, paging by pressing the track, no text selection while dragging, a 16px minimum thumb, `aria-hidden` on the bar, and when the bar shows (`type`).

```vue
<ScrollArea :type="bars" class="panel" :class="{ 'overlay-bars': bars === 'scroll' }">
  <ScrollAreaViewport role="region" aria-label="Conversations">
    <ScrollAreaContent>…</ScrollAreaContent>
  </ScrollAreaViewport>
  <ScrollAreaScrollbar orientation="vertical">
    <ScrollAreaThumb />
  </ScrollAreaScrollbar>
</ScrollArea>
```

```js
// Before UI SDK loads (the first ScrollArea registers these as non-inherited):
// lets the thumb read how far along the view is.
for (const axis of ["y", "x"]) {
  CSS.registerProperty({ name: `--scroll-area-progress-${axis}`, syntax: "<number>", inherits: true, initialValue: "0" });
}
```

```css
.panel { position: relative; height: 100%; }
.panel [data-slot="scroll-area-viewport"] { height: 100%; }
.panel [data-slot="scroll-area-content"] { padding-inline-end: 16px; } /* nothing under the hit zone is lost */

/* A 16px hit zone over the edge; takes no layout width */
.panel [data-slot="scroll-area-scrollbar"] {
  width: 16px; container-type: size;
  opacity: 0; transition: opacity 200ms var(--ease-out);
}
.panel [data-slot="scroll-area-scrollbar"]:is([data-visible], :hover, [data-dragging]) {
  opacity: 1; transition-duration: 0s;
}
/* The track, only while pointed at */
.panel [data-slot="scroll-area-scrollbar"]::before {
  content: ""; position: absolute; inset-block: 3px; inset-inline-end: 3px; width: 8px;
  border-radius: 999px; background: color-mix(in oklch, currentColor 6%, transparent);
  opacity: 0; transition: opacity 150ms var(--ease-out);
}
.panel [data-slot="scroll-area-scrollbar"]:hover::before { opacity: 1; }

/* The drawn thumb: 4px, capped at 40% of the track, at least 32px */
.panel [data-slot="scroll-area-thumb"] { position: relative; }
.panel [data-slot="scroll-area-thumb"]::before {
  --len: clamp(32px, 100%, 40cqh);
  content: ""; position: absolute; inset-inline-end: 3px; width: 4px; height: var(--len);
  top: calc((100% - var(--len)) * var(--scroll-area-progress-y)); /* travels the whole track */
  border-radius: 999px; background: color-mix(in oklch, currentColor 40%, transparent);
  transition: width 150ms var(--ease-out), background-color 150ms var(--ease-out);
}
.panel [data-slot="scroll-area-scrollbar"]:hover [data-slot="scroll-area-thumb"]::before {
  width: 8px; background: color-mix(in oklch, currentColor 50%, transparent);
}
.panel [data-slot="scroll-area-scrollbar"][data-dragging] [data-slot="scroll-area-thumb"]::before {
  background: color-mix(in oklch, currentColor 60%, transparent);
}
.panel.overlay-bars [data-slot="scroll-area-thumb"]::before { background: color-mix(in oklch, currentColor 30%, transparent); } /* lighter when bars only show while scrolling */
```

- **The cap.** When the content is only a little taller than the view, a proportional thumb fills most of the track and reads as a block. The drawn thumb is capped at 40% of the track and moves along it with the scroll progress, so it still reaches both ends; UI SDK's own thumb, which you press and drag, keeps its real size underneath.
- **Visibility.** UI SDK sets `data-visible` according to `type`, and with `type="scroll"` removes it about 0.8s after scrolling stops; the 200ms fade does the rest. A hidden bar ignores the pointer, so it never catches clicks meant for the content, but pointing at the edge doesn't reveal it either; `type="hover"` shows it while the pointer is anywhere over the area.
- **`currentColor`** makes the bar follow the text colour, so dark surfaces get light ink at the same opacities. Use the project's ink token instead when there is one.
- **In a menu or popover**, leave a lane on the bar's side so the thumb sits 6px clear of the rows' highlight and 6px from the menu's edge: a thumb on top of a highlighted row looks like a glitch.

## Follow the System Setting

The web can't read the system setting, only what the browser does with it. Measure that, and the custom bars stay in step with every other bar in the same browser:

```js
function drawsClassicBars() { // true: "Always" (classic bars); false: "When scrolling" (overlay bars)
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll";
  document.body.append(probe);
  const classic = probe.offsetWidth - probe.clientWidth > 0;
  probe.remove();
  return classic;
}
const bars = ref(drawsClassicBars() ? "auto" : "scroll"); // the ScrollArea's type
const remeasure = () => { bars.value = drawsClassicBars() ? "auto" : "scroll"; };
addEventListener("resize", remeasure);
addEventListener("focus", remeasure); // a mouse plugged in while the window was in the background
```

- `"auto"`: shown whenever the content overflows, like a classic bar. `"scroll"`: hidden at rest, shown while scrolling or dragging.
- Keep the probe free of any `::-webkit-scrollbar` styling, or it measures your styles instead of the system.
- macOS "Automatically based on mouse or trackpad" reports one or the other depending on the device, so the measurement covers it. Most Windows browsers report classic bars. On Linux it depends on the desktop and the browser. Phones report overlay bars.

## Wide Content: a Bar That Stays in View

A wide table taller than the window keeps its horizontal bar at its own bottom, out of sight: people have to scroll down to the end to scroll across. Make that bar sticky, so it stays at the bottom of the window while any of the table is in view. UI SDK positions the bar with inline styles, hence the `!important`:

```css
.wide [data-slot="scroll-area-scrollbar"][data-orientation="horizontal"] {
  position: sticky !important; bottom: 2px !important;
  height: 16px; margin-top: -16px; /* takes no room below the table */
  container-type: scroll-state;
}
.wide [data-slot="scroll-area-thumb"]::before {
  content: ""; display: block; height: 4px; margin-top: 9px; border-radius: 999px;
  background: color-mix(in oklch, currentColor 40%, transparent);
}
/* While stuck over rows, draw it solid so text never shows through */
@container scroll-state(stuck: bottom) {
  .wide [data-slot="scroll-area-thumb"]::before {
    background: #d6d6d6; box-shadow: 0 0 0 2px var(--surface);
  }
}
```

The root must not clip (`overflow: visible`, UI SDK's default), or the bar sticks inside it instead of the window. Where `scroll-state` queries are missing, the thumb simply keeps its normal colour.

## Marks on the Track

The track maps the whole content. It can show where things are.

**Search matches.** With in-page search open, mark each match on the track:

```js
function placeMarks(viewport, content, rail, targets, onPick) {
  const total = viewport.scrollHeight; // read everything first
  const top = content.getBoundingClientRect().top;
  const at = targets.map((el) => (el.getBoundingClientRect().top - top) / total);
  rail.replaceChildren(...targets.map((el, i) => { // then write
    const mark = document.createElement("i");
    mark.style.setProperty("--at", at[i]);
    mark.addEventListener("click", () => onPick(i, at[i] * total));
    return mark;
  }));
}
// onPick: scroll the match to 35% of the view and make it current in the search bar
const smooth = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
const goTo = (i, y) => viewport.scrollTo({ top: y - viewport.clientHeight * 0.35, behavior: smooth });
```

```css
.marks { position: absolute; inset-block: 3px; inset-inline-end: 0; width: 16px; pointer-events: none; }
.marks > i {
  position: absolute; inset-inline-end: 1px; top: calc(var(--at) * 100%);
  width: 12px; height: 4px; margin-top: -2px; border-radius: 999px;
  background: var(--highlight); pointer-events: auto;
}
.marks > i::after { content: ""; position: absolute; inset: -5px; } /* a bigger hit area */
.marks > i:hover { width: 16px; }
.marks > i[aria-current] { background: var(--highlight-strong); }
```

Put `<div class="marks" aria-hidden="true">` inside the `ScrollArea` root, after the scrollbar. Run `placeMarks` again when the results change, and from a `ResizeObserver` on the content, since streamed or loaded content moves everything ([performance.md](performance.md#read-layout-then-write)). Hovering a mark shows a card beside the track with the words around the match (about 30 characters before and 44 after, cut at word boundaries), the match highlighted, and where it is when that helps ("Table header"); no "Match 3 of 6" line, the search bar already says it.

**Landmarks** in long structured views (a chat's turns, a document's headings, a feed's days) use the same function with the landmarks as targets:

- One tick per landmark: 8 × 3px, 14px from the edge, ink at 22%; the one being read (the last landmark above 30% of the view) at 55%.
- Hidden at rest; they show while the pointer is over the bar or the thumb is dragged, fading in over 180ms, 30ms apart from the top.
- Ticks near the pointer grow like a dock: `width = 6 + 20 * k ** 1.6` px, with `k = Math.max(0, 1 - Math.abs(pointerY - tickY) / 100)`.
- The hover card: for a chat turn, the question and the start of the answer in whole sentences (two lines at most), plus what the answer holds ("Table with 17 rows"); for a heading, its title and first line. Click scrolls the landmark to 24px from the top.

**The current group.** While the thumb of a long list grouped by date, letter or category is dragged, show the group under the thumb in a small dark pill beside it (15px semibold, 9 × 14px padding), centred on the thumb, fading out over 140ms when the drag ends. Find the group from the thumb's position: the row at the same fraction of the view, `document.elementFromPoint(x, viewportTop + thumbCentre / trackHeight * viewport.clientHeight).closest("[data-group]")`.

**Hover cards** (matches and landmarks): about 330px wide, 16px padding, 18px radius, a 1px hairline and a soft shadow, placed 44px from the edge, centred on their mark and kept inside the window. They show at once; moving to the next mark replaces the content instead of fading.

## Everyone Else

- **Windows high contrast** draws its own colours: give the native bar back and hide yours.
  ```css
  @media (forced-colors: active) {
    [data-slot="scroll-area-viewport"] { scrollbar-width: auto !important; } /* UI SDK hides it inline */
    [data-slot="scroll-area-scrollbar"], .marks { display: none !important; }
  }
  ```
- **Touch** has no hover: the probe reports overlay bars, so the bar shows only while scrolling. Drop the hover cards; keep the thumb draggable or keep the native indicator.
- **Reduced motion**: no fades or easing on the thumb, marks and ticks; they show and hide at once.
- **Screen readers**: the bar, marks, ticks and bubble are hidden (`aria-hidden`); search results and landmarks stay reachable through the search bar's next and previous, and through real headings. The viewport keeps `role="region"` and a name, so keyboard users can focus and scroll it.

## Without UI SDK

The same method by hand, worth it only for a few areas:

- On the scrolling element: `scrollbar-width: none` (and `::-webkit-scrollbar { display: none }` for older WebKit).
- Over its edge, a 16px hit zone with a track and a thumb, `aria-hidden`, not focusable; the scrolling element stays the focusable one.
- Thumb length: the share in view times the track, at least 32px, at most 40%. One `requestAnimationFrame` loop for all visible areas reads `scrollTop` and sizes, then writes transforms; a `ResizeObserver` catches size changes; stop the loop when nothing is shown or moving. When the length changes because the content did, ease it: `len += (target - len) * (1 - Math.exp(-14 * dt))`; scrolling only moves it.
- Dragging the thumb scrolls in proportion; pressing the track pages by 90% of the view.

## Check

- With the system set to "Always", then "When scrolling" (and on Windows): no area loses width, bars show and hide as the setting says, nothing under the hit zone is lost.
- A view barely taller than its content: the thumb is at most 40% of the track.
- A wide table taller than the window: its bar is reachable without scrolling to the table's end, and when stuck it never makes text hard to read.
- Matches, landmarks and the bubble land where they point; dark mode, reduced motion, high contrast, touch and keyboard scrolling all checked.

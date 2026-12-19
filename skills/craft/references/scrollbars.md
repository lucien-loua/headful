# Scroll Bars

When the system shows its bars all the time (macOS set to "Always", a mouse plugged in, most Windows setups), each one takes about 15px from its scroll area and draws a grey track on every panel. The fix is not to restyle the browser's bar but to keep the browser's scrolling, hide only its bar, and draw a thin one on top that follows the system's setting. Then the bar can carry information: a capped thumb, a sticky bar for wide tables, search matches, landmarks.

Every snippet below was run in Chromium and WebKit with UI SDK 0.1 (beta), with classic and overlay bars, right to left, high contrast, reduced motion and touch emulation.

**Contents**
- [Start From What Exists](#start-from-what-exists)
- [The Page Keeps Its Own Bar](#the-page-keeps-its-own-bar)
- [A Thin Bar on Top](#a-thin-bar-on-top): UI SDK's `ScrollArea`, values, menus
- [Follow the System Setting](#follow-the-system-setting)
- [Wide Content: a Bar That Stays in View](#wide-content-a-bar-that-stays-in-view)
- [Marks on the Track](#marks-on-the-track): search matches, landmarks, hover cards
- [The Current Group](#the-current-group)
- [Everyone Else](#everyone-else): high contrast, reduced motion, touch, screen readers
- [Without UI SDK](#without-ui-sdk)
- [Check](#check)

## Start From What Exists

This is a change across a product, so diagnose before touching anything:

1. Find every scroll area: the page, sidebars, lists, chat or document views, tables and other wide content, menus, selects, popovers, dialogs, code blocks, text areas.
2. For each, note what it holds (long, grouped, searchable, wide) and what its bar looks like with the system set to show bars always, then only when scrolling.
3. Find existing bar styling (`::-webkit-scrollbar`, `scrollbar-width`, `scrollbar-color`, a scroll library), the colour tokens, dark mode, reduced motion and high contrast support, and whether UI SDK's `web.css` is loaded.
4. Report one row per area: where, what shows now, what is wrong, which sections below apply. Ask which areas and which parts to change, and change only those.

Build the bar once, as a shared component, and use it where approved. Scrolling itself stays native: wheel, trackpad momentum, keyboard, touch, scroll anchoring and find-in-page keep working. Never move content with transforms to fake scrolling, and don't confuse this with list virtualisation ([data.md](data.md)).

## The Page Keeps Its Own Bar

The document's own scroll belongs to the browser: its bar is what people expect, and it already follows the system. Tint it at most:

```css
:root { scrollbar-color: color-mix(in oklch, currentColor 35%, transparent) transparent; }
```

Never style `::-webkit-scrollbar` itself: a bar styled that way takes its width even when the system overlays its bars (8px measured with macOS set to "When scrolling"), and stops following the setting. `scrollbar-color` is inherited, and Chrome and Safari ignore `::-webkit-scrollbar` rules wherever it is set, so this one line also switches off any old `::-webkit-scrollbar` styling in the product: check what that styling was doing before removing it. The thin bar below is for areas inside the page: sidebars, panels, menus, chat views, tables.

**It runs past a sticky header, and that is right.** The whole page scrolls under the header. Making only the area below it scroll, to start the bar lower, costs more than it gives: Space and Page Down do nothing until that area has focus, and Back returns to its top instead of where the person was (both measured in Chromium and WebKit). Only a full-window app on a desktop (sidebar, fixed header, panels that each scroll) gives each panel its own area, with the thin bar.

That holds for the page only, whose bar belongs to the browser window. A part with its own frame (a dialog, a sheet, a side panel) scrolls like a native view: its head and its actions stay out of the scroll area, so its bar starts under the head and ends over the actions ([overlays.md](overlays.md#dialogs)).

## A Thin Bar on Top

UI SDK's `ScrollArea` keeps the browser doing the scrolling, hides only its bar, and draws one made of parts you style. It handles dragging the thumb, paging by pressing the track, no text selection while dragging, a 16px minimum thumb, `aria-hidden` on the bar, touch dragging, right to left, and when the bar shows (`type`).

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
// Before UI SDK loads: the first ScrollArea registers these as non-inherited, and
// registering them later throws (InvalidModificationError), leaving the drawn thumb stuck at the top.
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
/* UI SDK turns pointer events off on a hidden bar: keep them, so pointing at the edge shows it */
.panel.overlay-bars [data-slot="scroll-area-scrollbar"] { pointer-events: auto !important; }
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
- **Visibility.** UI SDK sets `data-visible` according to `type`. With `type="scroll"` it removes it about 0.7s after scrolling stops (its `scrollHideDelay`, 600ms by default, after 150ms of no scrolling; set `scroll-hide-delay` to change it), then the 200ms fade runs. With the pointer-events line, pointing at the hidden edge shows the bar too, and the fade starts when the pointer leaves. A press on the hidden edge pages like a press on the track; the 16px content padding keeps anything clickable out of that strip. An area that doesn't overflow has no bar at all (UI SDK sets `display: none`), so nothing shows when pointed at.
- **Paging.** Pressing the track pages by 87.5% of the view at once, and repeats while held. That is UI SDK's value; the hand-built bar below pages by 90%, eased over 260ms.
- **`currentColor`** makes the bar follow the text colour, so dark surfaces get light ink at the same opacities. Use the project's ink token instead when there is one.
- **In a menu or popover**, give the list a 10px lane on the bar's side and keep the thumb at 4px, so it sits 6px clear of the rows' highlight and 6px from the menu's edge, even when pointed at: a thumb on top of a highlighted row looks like a glitch.
  ```css
  .menu [data-slot="scroll-area-content"] { padding: 6px; padding-inline-end: 16px; } /* 6px, plus a 10px lane */
  .menu [data-slot="scroll-area-thumb"]::before,
  .menu [data-slot="scroll-area-scrollbar"]:hover [data-slot="scroll-area-thumb"]::before { inset-inline-end: 6px; width: 4px; }
  ```
- **Edge fades say there is more.** The root holds how far the content reaches past each edge, in pixels: `--scroll-area-overflow-y-start` and `-end`. A mask on the viewport turns them into fades that only show where there is more to scroll, and grow from nothing as the scroll starts. They aren't inherited: read them with `inherit`. The bar is the viewport's sibling, so the mask never fades it.
  ```css
  .panel [data-slot="scroll-area-viewport"] {
    --scroll-area-overflow-y-start: inherit; --scroll-area-overflow-y-end: inherit;
    --fade-start: min(24px, var(--scroll-area-overflow-y-start, 0px));
    --fade-end: min(24px, var(--scroll-area-overflow-y-end, 0px));
    mask-image: linear-gradient(to bottom, transparent, #000 var(--fade-start), #000 calc(100% - var(--fade-end)), transparent);
  }
  ```
  A fade and a line under a header say the same thing: use one.
- **A bar along a rounded corner stops before it.** Otherwise, at the end of the scroll, the thumb ends inside the curve and the container's clip cuts it. Inset that end by the corner's radius. UI SDK places the bar with inline `top` and `bottom`, so shorten it with a margin, which a box positioned on both sides respects:
  ```css
  .dialog-body:last-child > [data-slot="scroll-area-scrollbar"] { margin-block-end: 20px; } /* the dialog's radius */
  ```
- **With UI SDK's `web.css`** (its default look), its rules hide the bar with `visibility`, pad it, paint the real thumb and clip the root. Add:
  ```css
  .panel [data-slot="scroll-area-scrollbar"], .wide [data-slot="scroll-area-scrollbar"] { visibility: visible; padding: 0; }
  .panel [data-slot="scroll-area-thumb"], .wide [data-slot="scroll-area-thumb"] { background: none; } /* only the drawn thumb paints */
  .wide { overflow: visible; } /* see Wide Content */
  ```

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

- `"auto"`: shown whenever the content overflows, like a classic bar. `"scroll"`: hidden at rest, shown while scrolling, dragging or pointed at.
- A global `::-webkit-scrollbar` rule makes the probe measure that rule instead of the system. The `:root` tint above protects it in Chrome and Safari; without it, keep such rules out of the page.
- macOS "Automatically based on mouse or trackpad" reports one or the other depending on the device, so the measurement covers it. Most Windows browsers report classic bars. On Linux it depends on the desktop and the browser. Phones report overlay bars.
- Headless test browsers usually hide all bars, so the probe reports overlay bars there. To test classic bars, run Chromium headed with `--disable-features=OverlayScrollbar`.

## Wide Content: a Bar That Stays in View

A wide table taller than the window keeps its horizontal bar at its own bottom, out of sight: people have to scroll down to the end to scroll across. Make that bar sticky, so it stays at the bottom of the window (or of the vertical scroll area around it) while any of the table is in view. UI SDK positions the bar with inline styles, hence the `!important`:

```css
.wide [data-slot="scroll-area-scrollbar"][data-orientation="horizontal"] {
  position: sticky !important; bottom: 2px !important;
  height: 16px; margin-top: -16px; /* takes no room below the table */
  container-type: scroll-state;
}
.wide [data-slot="scroll-area-thumb"] { position: relative; height: 100%; }
.wide [data-slot="scroll-area-thumb"]::before {
  content: ""; position: absolute; inset-inline: 0; bottom: 3px; height: 4px; border-radius: 999px;
  background: color-mix(in oklch, currentColor 40%, transparent);
  transition: height 150ms var(--ease-out), background-color 150ms var(--ease-out);
}
.wide [data-slot="scroll-area-scrollbar"]:hover [data-slot="scroll-area-thumb"]::before {
  height: 8px; background: color-mix(in oklch, currentColor 50%, transparent);
}
.wide [data-slot="scroll-area-scrollbar"][data-dragging] [data-slot="scroll-area-thumb"]::before {
  background: color-mix(in oklch, currentColor 60%, transparent);
}
/* While stuck over rows, draw it solid so text never shows through; normal again when pointed at or dragged */
@container scroll-state(stuck: bottom) {
  .wide [data-slot="scroll-area-scrollbar"]:not(:hover, [data-dragging]) [data-slot="scroll-area-thumb"]::before {
    background: #d6d6d6; box-shadow: 0 0 0 2px var(--surface);
  }
}
```

- Position the drawn thumb absolutely, as here: a `margin-top` on it merges with the bar's `-16px` margin and leaves a gap under the table.
- The root must not clip, or the bar sticks inside it instead of the window. UI SDK's parts don't clip by default, but its `web.css` sets `overflow: hidden` on every root: set `overflow: visible` on the wide ones.
- Where `scroll-state` queries are missing (WebKit, when tested), the bar still sticks; the thumb keeps its normal colour.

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

// Marks sit over the thumb: a press on one that lies on the thumb drags the thumb instead
function thumbWins(thumb, rail) {
  rail.addEventListener("pointerdown", (e) => {
    const t = thumb.getBoundingClientRect();
    if (e.clientY < t.top || e.clientY > t.bottom) return; // off the thumb: the mark's click goes to its match
    e.stopPropagation();
    thumb.dispatchEvent(new PointerEvent("pointerdown", e));
  });
}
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

Put `<div class="marks" aria-hidden="true">` inside the `ScrollArea` root, after the scrollbar, and call `thumbWins(thumbElement, rail)` once: without it, a press on the thumb where a mark lies neither drags nor goes to the match. Run `placeMarks` again when the results change, and from a `ResizeObserver` on the content, since streamed or loaded content moves everything ([performance.md](performance.md#read-layout-then-write)).

**Landmarks** in long structured views (a chat's turns, a document's headings, a feed's days) use the same function with the landmarks as targets, on a second rail:

```css
.ticks { position: absolute; inset-block: 3px; inset-inline-end: 14px; width: 34px; pointer-events: none; }
.ticks > i {
  position: absolute; inset-inline-end: 0; top: calc(var(--at) * 100%);
  width: 8px; height: 3px; margin-top: -1.5px; border-radius: 999px;
  background: color-mix(in oklch, currentColor 22%, transparent);
  opacity: 0; transition: opacity 180ms var(--ease-out);
}
.ticks > i[aria-current] { background: color-mix(in oklch, currentColor 55%, transparent); }
.ticks > i::after { content: ""; position: absolute; inset-block: -4px; inset-inline: -6px 0; } /* never over the bar */
.panel[data-landmarks] .ticks { pointer-events: auto; }
.panel[data-landmarks] .ticks > i { opacity: 1; transition-delay: calc(var(--i) * 30ms); } /* in from the top; out together */
```

```js
// Shown while the pointer is over the bar or the ticks, or the thumb is dragged.
// An attribute, not :has(:hover): WebKit (Safari) drops the hover between the bar and the ticks.
function showLandmarks(root, bar, rail) {
  const inside = (el) => el && (bar.contains(el) || rail.contains(el));
  const set = () => root.toggleAttribute("data-landmarks", bar.matches(":hover") || rail.matches(":hover") || bar.hasAttribute("data-dragging"));
  for (const el of [bar, rail]) {
    el.addEventListener("pointerenter", () => root.setAttribute("data-landmarks", ""));
    el.addEventListener("pointerleave", (e) => { if (!inside(e.relatedTarget)) requestAnimationFrame(set); });
  }
  new MutationObserver(set).observe(bar, { attributeFilter: ["data-dragging"] });
}
// Ticks near the pointer grow like a dock (listen to pointermove on the bar and the rail)
function dock(ticks, pointerY) {
  const ys = ticks.map((t) => { const r = t.getBoundingClientRect(); return r.top + r.height / 2; }); // read
  ticks.forEach((t, i) => { // then write
    const k = Math.max(0, 1 - Math.abs(pointerY - ys[i]) / 100);
    t.style.width = `${6 + 20 * k ** 1.6}px`;
  });
}
// The one being read: the last landmark above 30% of the view, or at the very end, the last one in view
function currentLandmark(viewport, landmarks) {
  const box = viewport.getBoundingClientRect();
  const atEnd = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 1;
  const line = atEnd ? box.bottom : box.top + viewport.clientHeight * 0.3;
  let current = -1;
  landmarks.forEach((el, i) => { if (el.getBoundingClientRect().top <= line) current = i; });
  return current;
}
```

Set `--i` on each tick (its index) after `placeMarks`, mark the current one with `aria-current` on scroll (in a `requestAnimationFrame`), clear the widths when the pointer leaves the root, and on click scroll the landmark to 24px from the top (`y - 24`). Without the end rule, the last short turns of a chat never become current.

**Hover cards** (matches and landmarks): one card element, reused, beside the track.

```js
function showCard(card, root, mark, fill) {
  fill(card); card.hidden = false;
  const area = root.getBoundingClientRect(), m = mark.getBoundingClientRect(), h = card.offsetHeight;
  const rtl = getComputedStyle(root).direction === "rtl";
  card.style.left = rtl ? `${area.left + 44}px` : `${area.right - 44 - card.offsetWidth}px`; // 44px from the edge
  card.style.top = `${Math.min(Math.max(8, m.top + m.height / 2 - h / 2), innerHeight - h - 8)}px`; // centred, inside the window
}
// The words around a match: about 30 characters before and 44 after, cut at spaces, … where cut
function excerpt(text, start, end, before = 30, after = 44) {
  let from = Math.max(0, start - before), to = Math.min(text.length, end + after);
  if (from > 0) { const space = text.indexOf(" ", from - 1); from = space !== -1 && space < start ? space + 1 : start; }
  if (to < text.length) { const space = text.lastIndexOf(" ", to); to = space > end ? space : end; }
  return { before: (from > 0 ? "…" : "") + text.slice(from, start), match: text.slice(start, end), after: text.slice(end, to) + (to < text.length ? "…" : "") };
}
```

```css
.card {
  position: fixed; z-index: 10; width: 330px; box-sizing: border-box; padding: 16px; border-radius: 18px;
  background: var(--surface); border: 1px solid color-mix(in oklch, currentColor 12%, transparent);
  box-shadow: 0 8px 28px rgb(0 0 0 / 0.12);
}
.card p { margin: 0; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
```

Show it on `pointerover` of a mark or tick, and hide it on `pointerout` when the pointer leaves the rail. It shows at once; moving to the next mark replaces its content instead of fading. A match's card: the excerpt with the match in a `<mark>`, and where it is when that helps ("Table header"); no "Match 3 of 6" line, the search bar already says it. A landmark's card: for a chat turn, the question and the start of the answer in whole sentences (two lines at most), plus what the answer holds ("Table with 17 rows"); for a heading, its title and first line.

## The Current Group

While the thumb of a long list grouped by date, letter or category is dragged, show the group beside the thumb in a small dark pill, centred on the drawn thumb, fading out over 140ms when the drag ends:

```css
.bubble {
  position: absolute; inset-inline-end: 24px; z-index: 5; translate: 0 -50%;
  padding: 9px 14px; border-radius: 999px; background: #111; color: #fff; font: 600 15px/1 system-ui, sans-serif;
  opacity: 0; transition: opacity 140ms var(--ease-out); pointer-events: none;
}
.panel:has([data-slot="scroll-area-scrollbar"][data-dragging]) .bubble { opacity: 1; transition-duration: 0s; }
```

```js
// The row beside the drawn thumb's centre (the drawn thumb is capped, so compute it like the CSS does)
function groupAtThumb(root) {
  const viewport = root.querySelector('[data-slot="scroll-area-viewport"]');
  const bar = root.querySelector('[data-slot="scroll-area-scrollbar"]').getBoundingClientRect();
  const real = root.querySelector('[data-slot="scroll-area-thumb"]').offsetHeight;
  const len = Math.min(Math.max(32, real), bar.height * 0.4);
  const max = viewport.scrollHeight - viewport.clientHeight;
  const centre = bar.top + (bar.height - len) * (max > 0 ? viewport.scrollTop / max : 0) + len / 2;
  const row = document.elementFromPoint(viewport.getBoundingClientRect().left + 8, centre)?.closest("[data-group]");
  return { group: row?.dataset.group, centre: centre - root.getBoundingClientRect().top }; // text and top for the bubble
}
```

Put `<div class="bubble" aria-hidden="true">` in the root and update it on scroll (in a `requestAnimationFrame`) and when `data-dragging` appears on the bar (a `MutationObserver`): sizes measured at load can be stale, so a drag that starts without moving would show the bubble a few pixels off.

## Everyone Else

- **Windows high contrast** draws its own colours: give the native bar back and hide everything custom.
  ```css
  @media (forced-colors: active) {
    [data-slot="scroll-area-viewport"] { scrollbar-width: auto !important; } /* UI SDK hides it inline */
    [data-slot="scroll-area-scrollbar"], .marks, .ticks, .bubble, .card { display: none !important; }
  }
  ```
- **Reduced motion**: no fades or easing on the bar, thumb, marks, ticks and bubble; they show and hide at once, and marks jump to their match (`smooth` above).
  ```css
  @media (prefers-reduced-motion: reduce) {
    .panel [data-slot="scroll-area-scrollbar"], .panel [data-slot="scroll-area-scrollbar"]::before,
    .panel [data-slot="scroll-area-thumb"]::before, .marks > i, .ticks > i, .bubble { transition: none; }
  }
  ```
- **Touch** has no hover: the probe reports overlay bars, so the bar shows only while scrolling. UI SDK's thumb can be dragged with a finger and the content still scrolls natively. Drop the hover cards and ticks (`@media (hover: none)`).
- **Screen readers**: the bar, marks, ticks, bubble and cards are hidden (`aria-hidden`); search results and landmarks stay reachable through the search bar's next and previous, and through real headings. The viewport keeps `role="region"` and a name, so keyboard users can Tab to it and scroll it with the arrow keys.

## Without UI SDK

The same method by hand, worth it only for a few areas. One frame loop serves every bar, reads all sizes before writing, and stops when nothing moves; the length eases only when the content changes, scrolling only moves it.

```css
.area { position: relative; }
.area > .scroller { height: 100%; overflow: auto; scrollbar-width: none; padding-inline-end: 16px; }
.area > .scroller::-webkit-scrollbar { display: none; } /* older WebKit */
.thin-bar { position: absolute; inset-block: 0; inset-inline-end: 0; width: 16px; touch-action: none; user-select: none; }
.thin-bar[hidden] { display: none; }
.thin-bar > i {
  position: absolute; top: 0; inset-inline-end: 3px; width: 4px; border-radius: 999px;
  background: color-mix(in oklch, currentColor 40%, transparent);
  transition: width 150ms var(--ease-out), background-color 150ms var(--ease-out);
}
.thin-bar:hover > i { width: 8px; background: color-mix(in oklch, currentColor 50%, transparent); }
.thin-bar[data-dragging] > i { background: color-mix(in oklch, currentColor 60%, transparent); }
```

```js
const bars = new Set();
let frame = 0, last = 0;
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 0.1) : 1 / 60;
  last = now; frame = 0;
  const writes = [...bars].filter((b) => b.dirty).map((b) => b.read()); // read every area first
  let moving = false;
  for (const write of writes) moving = write(dt) || moving;               // then write
  if (moving) frame = requestAnimationFrame(tick); else last = 0;         // stop when nothing moves
}
const wake = () => { frame ||= requestAnimationFrame(tick); };

function thinBar(area) { // area holds .scroller, focusable (tabindex="0", role="region", a name)
  const scroller = area.querySelector(".scroller");
  const bar = document.createElement("div"), thumb = document.createElement("i");
  bar.className = "thin-bar"; bar.setAttribute("aria-hidden", "true");
  bar.append(thumb); area.append(bar);
  const state = { dirty: true, len: 0 };
  state.read = () => {
    const track = bar.clientHeight, view = scroller.clientHeight, total = scroller.scrollHeight;
    const max = total - view, top = scroller.scrollTop;
    const target = Math.min(Math.max(32, track * view / total), track * 0.4); // share in view, 32px to 40%
    return (dt) => {
      state.len = state.len ? state.len + (target - state.len) * (1 - Math.exp(-14 * dt)) : target;
      if (Math.abs(target - state.len) < 0.5) state.len = target;
      bar.hidden = max < 1;
      thumb.style.height = `${state.len}px`;
      thumb.style.transform = `translateY(${max > 0 ? (track - state.len) * top / max : 0}px)`;
      return (state.dirty = state.len !== target);
    };
  };
  const update = () => { state.dirty = true; wake(); };
  scroller.addEventListener("scroll", update, { passive: true });
  const ro = new ResizeObserver(update);
  ro.observe(scroller); for (const child of scroller.children) ro.observe(child);
  thumb.addEventListener("pointerdown", (e) => { // drag: scroll in proportion
    e.preventDefault(); e.stopPropagation();
    thumb.setPointerCapture(e.pointerId); bar.setAttribute("data-dragging", "");
    const y0 = e.clientY, top0 = scroller.scrollTop;
    const travel = bar.clientHeight - state.len, max = scroller.scrollHeight - scroller.clientHeight;
    const move = (m) => { scroller.scrollTop = top0 + (m.clientY - y0) / travel * max; };
    thumb.addEventListener("pointermove", move);
    thumb.addEventListener("lostpointercapture", () => { bar.removeAttribute("data-dragging"); thumb.removeEventListener("pointermove", move); }, { once: true });
  });
  bar.addEventListener("pointerdown", (e) => { // track: page by 90% of the view over 260ms
    if (e.target !== bar) return;
    e.preventDefault();
    const from = scroller.scrollTop;
    const to = from + (e.clientY > thumb.getBoundingClientRect().bottom ? 1 : -1) * scroller.clientHeight * 0.9;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { scroller.scrollTop = to; return; }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / 260);
      scroller.scrollTop = from + (to - from) * (1 - (1 - t) ** 3);
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  bars.add(state); wake();
}
```

Add the system-setting visibility, the marks and the rest from the sections above in the same way.

## Check

- With the system set to "Always", then "When scrolling" (and on Windows): no area loses width, bars show and hide as the setting says, nothing under the hit zone is lost.
- A view barely taller than its content: the thumb is at most 40% of the track and still reaches both ends.
- A wide table taller than the window: its bar is reachable without scrolling to the table's end, leaves no gap under the table, and when stuck it never makes text hard to read.
- Matches, landmarks and the bubble land where they point; the thumb still drags where a mark lies on it; dark mode, right to left, reduced motion, high contrast, touch and keyboard scrolling all checked.

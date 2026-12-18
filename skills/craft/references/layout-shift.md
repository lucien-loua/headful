# Nothing Moves Once It Is There

Text being read gets pushed down by an image that arrives late; the button about to be pressed slides away when the one beside it says "Following". The rule behind every fix is the same: an element takes the same room in every state it can be in (loading, loaded, empty, chosen, busy, done, with an error, translated, in another theme), and changes happen inside that room. Where a size really has to change, it eases to the new size instead of jumping.

The examples use plain CSS, small functions and UI SDK's web components; the functions run once the components are defined, and in a framework once the element is mounted, with the same parts, `data-slot` attributes and CSS. Every snippet was run in Chromium and WebKit.

**Contents**
- [Start From What Exists](#start-from-what-exists): where shifts come from, how to record them, the report
- [Media and Embeds](#media-and-embeds)
- [Controls Whose Label Changes](#controls-whose-label-changes)
- [Messages Under Fields](#messages-under-fields)
- [Numbers and Badges](#numbers-and-badges)
- [Chosen, Hovered and Focused](#chosen-hovered-and-focused)
- [Content That Loads](#content-that-loads)
- [Inserted UI, Fonts, Scroll Bars](#inserted-ui-fonts-scroll-bars)
- [Movement That Is Meant](#movement-that-is-meant)
- [Check](#check)

## Start From What Exists

Fix things where they are built: the shared components, styles and tokens first, so every use gets the fix, then the screens that build their own. Use the project's own image component, skeletons, button, field, tabs and toast, and the platform (CSS, HTML attributes) before code. Add no dependency, skeleton system or layout-shift monitor unless asked, and change nothing about how a settled element looks or behaves: only how much room it takes while it changes.

1. **Read the product** for what changes size or appears after the first paint, and what moves because of it:
   - Media: images, avatars, logos, thumbnails, background images, players, iframes and embeds (maps, posts, payment and video widgets), ad slots, charts and canvases sized by their data, icons loaded as images or fonts.
   - Content that loads: lists, tables, feeds, cards, search results and their counts, dashboard widgets, server-rendered pages that change on the client (hydration, feature flags, A/B tests, user-specific content), infinite scroll and "load more", empty states, skeletons and spinners that are replaced.
   - Text: web fonts swapping in, longer translations, labels that change ("Follow" / "Following", "Copy" / "Copied"), relative times, names that load, text that turns bold when chosen or hovered, truncation that kicks in late.
   - Numbers: prices, totals, counts and badges (9 becoming 10), timers, percentages, scores, chart axes and legends.
   - Controls with states: buttons with loading or done states, follow, like and save toggles, tabs, filters and navigation marked by weight, selects whose label is the chosen option, chips added or removed, accordions and "read more", search fields that widen.
   - Forms: validation errors, hints, counters, strength meters, success messages, fields that depend on another, autofill.
   - Things inserted into the flow: cookie and consent banners, announcement bars, "new posts" bars, install prompts, toasts in the flow, sticky headers that change height, the phone's keyboard.
   - The page: scroll bars appearing, scroll locking for dialogs, layout that changes when a font, a stylesheet or a script arrives, breakpoints decided by script, hover and focus styles that add borders or padding.
2. **Record it.** Load each main page and walk the main flows with Chrome DevTools: the Performance panel's Layout shifts track, and Rendering > Layout shift regions, which flashes what moved. Note the worst shifts and each page's CLS. CLS leaves out shifts within half a second of a click or key press, so a button that widens when pressed, an error that appears on submit or a tab that grows when chosen don't count, though they move what is under the pointer: find those with the flashing regions and by eye.
3. **Report before changing anything**, one row per jump, then the shared changes (which components, styles or tokens, and what else each one fixes) apart from the per-screen ones. Ask which rows to change, and change only those.

| Where | Component | Triggered by | What moves, and how far | Fix | Shared or local |
|---|---|---|---|---|---|
| Invoice list | `Avatar` | photo loads | names shift 8px right | [Media](#media-and-embeds) | Shared |

Decide every element's room from its largest state, not its first one; a control whose label changes is the exception ([below](#controls-whose-label-changes)). Check text against the longest translation.

## Media and Embeds

Give every `img` and `video` its `width` and `height` attributes: the browser takes the ratio from them and reserves the room before a byte arrives. Make it a block and repeat the ratio in `aspect-ratio`: an image that fails to load turns into its alt text, which as an inline box ignores width and ratio in both engines, and WebKit drops the ratio of the attributes even on a block. Where the size is set by CSS, give the box an `aspect-ratio` and the media `object-fit`. Show a placeholder in the reserved room and fade the media in over it:

```html
<img class="media" src="/photos/42.jpg" width="1600" height="900" style="aspect-ratio: 1600 / 900" alt="Warehouse at dawn">
<div class="embed"><iframe src="https://maps.example.com/embed/42" title="Map of the warehouse"></iframe></div>
```

```css
.media { display: block; width: 100%; height: auto; } /* height: auto keeps the ratio of width and height */
.media, .embed { background: var(--placeholder); } /* a pale surface while it loads */
.embed { aspect-ratio: 16 / 9; }
.embed iframe { display: block; width: 100%; height: 100%; border: 0; } /* inline, it adds a line's descent under the box */

.media { opacity: 0; transition: opacity 200ms ease-out; }
.media[data-loaded] { opacity: 1; }
@media (prefers-reduced-motion: reduce) { .media { transition: none; } }
```

```js
// Fade in once decoded; an image already in the cache shows at once
for (const img of document.querySelectorAll("img.media")) {
  const show = () => img.toggleAttribute("data-loaded", true);
  if (img.complete) show(); else img.addEventListener("load", show, { once: true });
  img.addEventListener("error", show, { once: true }); // the alt text and the placeholder stay
}
```

- Players, maps, charts, canvases and ad slots get a fixed size or ratio before they load, from the largest thing they can show.
- Avatars and logos keep one size whether the image loaded or the fallback shows: size the avatar's root (`ui-avatar`), not the image. UI SDK's `delay` on `ui-avatar-fallback` avoids a flash of initials when the image is quick; with web components, also hide the delayed fallback until it is defined, or it shows in the first frame: `ui-avatar-fallback[delay]:not(:defined) { visibility: hidden; }`.
- A background image is decoration: its box takes its size from the content or a ratio, never from the image.

## Controls Whose Label Changes

**While busy**, a control keeps the width it had when pressed and shows a centred spinner in place of the label: UI SDK's `Button` with its idle and pending contents stacked in one cell ([states.md](states.md#buttons-that-wait)). Don't reserve the width of the longest label: the shorter ones would sit in empty room.

**When it settles on a label of another length** (Follow / Following, Save / Saved, Show more / Show less), ease its width to the new label over about 240ms on an ease-out, cross-fading the old label out and the new one in, so what sits beside it glides instead of jumping. With reduced motion, change at once.

```html
<ui-toggle><button class="settles" type="button"><span data-label>Follow</span></button></ui-toggle>
```

```css
.settles { display: inline-grid; place-items: center; box-sizing: border-box; overflow: clip; white-space: nowrap; }
.settles > * { grid-area: 1 / 1; } /* the leaving label sits on the new one */
```

```js
const easeOut = { duration: 240, easing: "cubic-bezier(0.23, 1, 0.32, 1)" };
function settleLabel(control, text) {
  const label = control.querySelector("[data-label]");
  control.querySelectorAll("[data-leaving]").forEach((el) => el.remove()); // a press during the last change
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { label.textContent = text; return; }
  const from = control.getBoundingClientRect().width;
  const leaving = label.cloneNode(true);
  label.textContent = text;
  const to = control.getBoundingClientRect().width;
  leaving.removeAttribute("data-label");
  leaving.setAttribute("data-leaving", "");
  leaving.setAttribute("aria-hidden", "true");
  label.before(leaving);
  control.animate({ width: [`${from}px`, `${to}px`] }, easeOut);
  label.animate({ opacity: [0, 1] }, easeOut);
  leaving.animate({ opacity: [1, 0] }, { ...easeOut, duration: 120 }).finished.then(() => leaving.remove());
}

const follow = document.querySelector("ui-toggle:has(.settles)");
follow.addEventListener("pressedchange", (event) => settleLabel(follow.querySelector(".settles"), event.detail.value ? "Following" : "Follow"));
```

- The toggle already says its state with `aria-pressed`; the label is for the eyes. A button that isn't a toggle gets its new name from the new label.
- Controls that flip often (play/pause, like) use labels of about the same length, or change only the icon and the colour ([animations.md](animations.md) has the icon swap).
- Where the layout allows, put a control whose width changes at the end of its row, next to free room.

## Messages Under Fields

Keep a line under each field that can show one: the hint when there is one, empty room otherwise, and the error in the same place. UI SDK's `Field` gives every part `data-invalid` once a submit finds the field invalid, so the hint can give its room to the error:

```html
<ui-field name="email">
  <ui-field-label>Email</ui-field-label>
  <ui-input><input type="email" autocomplete="email" required></ui-input>
  <div class="field-message">
    <ui-field-description>We send the receipt here.</ui-field-description>
    <ui-field-error match="valueMissing">Enter your email address.</ui-field-error>
  </div>
</ui-field>
```

```css
.field-message { display: grid; min-height: 1lh; } /* a line even without a hint */
.field-message > * { grid-area: 1 / 1; }
.field-message [data-slot="field-description"][data-invalid] { visibility: hidden; } /* the error takes its place */
```

- Plan the room for the longest message in the longest translation: `min-height: 2lh` where it can wrap, or move the detail into a tooltip.
- Character counters and strength meters have their room from the start, empty or at zero.
- A field that appears because of another reveals with an animated height, not a jump ([animations.md](animations.md#expanding-and-collapsing)). A success message replaces the form or sits in room it already had.

## Numbers and Badges

Every number that changes, and every column of numbers, gets `tabular-nums`, so 1 and 8 take the same width. Where the number of digits can change (9% to 100%, prices, timers), the box takes the width of its longest value and the number aligns to the end, so what follows stays put. `min-width` in `ch` is enough for digits alone; with a `%`, a currency or a `+`, which are wider than a digit, reserve the widest text itself in the same cell. A badge keeps one size from 1 to 99+ the same way:

```html
<span class="holds" data-widest="100%"><span>9%</span></span>
<span class="holds badge" data-widest="99+"><span>9</span></span>
```

```css
.holds { display: inline-grid; justify-items: end; font-variant-numeric: tabular-nums; }
.holds::after { content: attr(data-widest) / ""; visibility: hidden; } /* never seen, never read */
.holds::after, .holds > * { grid-area: 1 / 1; }
.badge { justify-items: center; }
```

## Chosen, Hovered and Focused

- Text marked by weight keeps its bold width in both states ([typography.md](typography.md#bold-without-pushing)), or the chosen item is marked by colour, a background or an underline instead.
- Hover and focus never add a border or padding. Use `outline` or `box-shadow`, which take no room, or a border that is always there and only changes colour:

```css
.chip { border: 1px solid transparent; }
.chip:hover { border-color: var(--border-strong); }
.chip:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
```

## Content That Loads

- Skeletons and placeholders match what replaces them: the same line heights, image ratios and number of rows, from the component's own loading state ([states.md](states.md#loading)). An empty state takes about the room of the content that replaces it.
- What the server renders matches the client's first render: user-specific content, flags and experiments are decided on the server, or get their room reserved until they are.
- A list that updates while being read keeps the reader's place. Once it is scrolled, the browser keeps it by itself when something is added above what is in view (scroll anchoring, in Chromium and WebKit; don't turn it off with `overflow-anchor: none`). At the very top, where the reader of a feed sits, nothing anchors and everything is pushed down: add new items at the end, or behind a "Show 3 new" control that inserts them when pressed:

```js
// New items wait; the reader decides when the list moves
function holdNew(list, button) {
  const waiting = [];
  button.hidden = true;
  button.addEventListener("click", () => { list.prepend(...waiting.splice(0)); button.hidden = true; });
  return (item) => { waiting.unshift(item); button.textContent = `Show ${waiting.length} new`; button.hidden = false; };
}
```

Place the button over the top of the list with `position: absolute`, so showing it moves nothing either; a sticky button would take room in the list.

## Inserted UI, Fonts, Scroll Bars

- **Banners, cookie notices, "new posts" bars and toasts** float over the content (`position: fixed`, UI SDK's `ToastRegion`), have their room reserved from the start, or are inserted only below what the reader can see.
- **Sticky headers** keep one height. One that shrinks on scroll keeps its box at full height and shrinks only what is drawn inside (a background layer scaled from its top, the title moved with `translate`), or is `position: fixed` over room reserved for its full height. A sticky 64px header going to 40px by `height` moved the content by 24px; shrunk by a transform, or fixed, by nothing.
- **Fonts**: match the fallback to the web font with `size-adjust` and the three metric overrides (`size-adjust` alone still moved five lines by 30px), preload the main font, and use `font-display: optional` where a late font isn't worth a jump ([typography.md](typography.md#loading-fonts)).
- **Scroll bars**: `scrollbar-gutter: stable` on scrolling elements and on `html` for the page; when a dialog locks scrolling, the gutter stays so the page doesn't move sideways ([overlays.md](overlays.md)).

## Movement That Is Meant

An accordion opening, an item added to a list or removed from it, toasts stacking: the elements around them should move, so animate the movement instead of letting it jump. Height with UI SDK's measured `--collapsible-panel-height` and `--accordion-panel-height`, or one grid row from `0fr` to `1fr` ([animations.md](animations.md#expanding-and-collapsing)); what appears or moves on its own uses `transform` and `opacity`, which push nothing. Never switch an element between `display: none` and shown inside the flow without reserving its room or animating it.

## Check

- Throttle the network (Slow 4G) and the CPU and reload each main page: nothing below an image, an embed, a font or loaded data moves when it arrives. Each page's CLS is under 0.1.
- Every tab bar, filter and navigation: nothing moves when another item is chosen or hovered.
- Every updating number: nothing beside it moves, including when it gains a digit.
- Every control that changes its label: it keeps its width while busy, and its neighbours glide, never jump, when the label changes; with reduced motion it changes at once.
- Every form, submitted with errors and with success: what is below stays put.
- Dialogs and menus: the page doesn't move sideways when they open or close.
- The longest translation and a narrow phone width.
- With Rendering > Layout shift regions on, the main flows flash nothing.

# When Text Runs Out of Room

A window narrows, real data is longer than the mock-up, a translation runs a third longer: text and controls outgrow their space. The default answer, an ellipsis at the end of everything, cuts the part that tells items apart, gives no hint that more lies past the edge, and leaves no way to read the rest. Decide what must stay, let the layout and the secondary elements give way first, and only then hide or shorten what remains.

The examples use plain CSS, small functions and UI SDK's web components (`<ui-tooltip>`…); the functions run once the components are defined (`await customElements.whenDefined("ui-tabs")`), and in a framework once the element is mounted, with the same parts, `data-slot` attributes and CSS. Every snippet was run in Chromium and WebKit.

**Contents**
- [Start From What Exists](#start-from-what-exists)
- [Give Way in Order](#give-way-in-order): icons for labels, dots for pills, compact figures, truncation last
- [Keep What Tells Items Apart](#keep-what-tells-items-apart): similar names, numbers checked by eye, exact figures
- [Rows That Scroll: Fade Only Where More Waits](#rows-that-scroll-fade-only-where-more-waits): tab strips, long menu labels
- [Tooltips Only for What Is Cut](#tooltips-only-for-what-is-cut)
- [Other Overflows](#other-overflows): breadcrumbs, toolbars, avatar stacks, previews, long strings, languages
- [Check](#check)

## Start From What Exists

1. Look at every place text or controls can run out of room at the narrowest supported width, in the narrowest panel each component lives in, with the longest real data (IDs, names, amounts) and the longest translation (German or Russian, or a pseudo-locale 40% longer).
2. For each: what is cut now, what is lost (the part that differs, digits, the way to read the rest), and the fix from the sections below.
3. List them and ask which to change. Change them with the project's existing components, and leave alone what already fits.

## Give Way in Order

When a component narrows, its parts step back in a fixed order, and text truncation comes last:

1. The layout wraps or stacks; a title wraps onto two lines (`text-wrap: balance`) instead of being cut.
2. Secondary details go: comparison notes, avatars in a list, hints.
3. Words become graphics: a workspace switcher keeps its avatar, secondary buttons keep their icon (the label moves into a tooltip and stays the accessible name), status pills become coloured dots, the search hint shortens to one word.
4. Figures shrink a little, then switch to a compact format ([below](#exact-figures-never-an-ellipsis)).
5. Only then do names truncate, with the full name on hover.

Follow the component's own width with container queries, not the window's: the same list in a phone and in a side panel of a wide monitor then has the same density.

```css
.workspace { container: workspace / inline-size; }
.page-title { text-wrap: balance; }

@container workspace (width < 48rem) {
  .metric .compare { display: none; }
}
@container workspace (width < 40rem) {
  /* Visually hidden, still read, copied and found */
  .switcher .name, .shrinks-to-icon .label, .status .text {
    position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap;
  }
  .customers .avatar { display: none; }
  .status::before { content: ""; display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: currentColor; }
}
```

```js
// The search hint shortens with its field; the field keeps its own label (aria-label or <label>)
function shortHint(input, long, short, below = 220) {
  new ResizeObserver(([entry]) => { input.placeholder = entry.contentRect.width < below ? short : long; }).observe(input);
}
```

- The hidden label stays in the button, so the button keeps its name, and [the tooltip that shows only when text is cut](#tooltips-only-for-what-is-cut) shows it for a button reduced to its icon too (a visually hidden label counts as cut).
- A dot alone says its status only in colour. Keep the word for screen readers (as above) and show it in a tooltip on hover, and where status drives decisions keep a short word or distinct shapes.
- Set the breakpoints where the longest real content stops fitting, measured in the narrowest panel.

## Keep What Tells Items Apart

### Similar names: cut the part they share

Invoice numbers, order IDs, versioned file names and paths often share their start. Cut at the end, `Contract-Acme-2026-draft.pdf`, `…-redline.pdf` and `…-signed.pdf` all read `Contract-Acme-20…`. Shrink the shared part and keep the part that differs:

```js
const graphemes = (text) => [...new Intl.Segmenter().segment(text)].map((g) => g.segment);

// For names shown together: where each one starts to differ (at a separator), keeping at most `keep` characters
function splitPoints(names, keep = 24) {
  const lists = names.map(graphemes);
  let shared = 0;
  while (lists.every((g) => shared < g.length - 1 && g[shared] === lists[0][shared])) shared++;
  while (shared > 0 && !/[\s\-_./]/.test(lists[0][shared - 1])) shared--; // back to a separator
  return lists.map((g) => g.slice(0, Math.max(shared, g.length - keep)).join("").length); // index for slice()
}
```

```html
<!-- text.slice(0, at) and text.slice(at), with no space between the spans; a link gets the whole name as its label -->
<a href="/files/42" aria-label="Contract-Acme-2026-redline.pdf"><span class="cut-middle"><span class="start">Contract-Acme-2026-</span><span class="end">redline.pdf</span></span></a>
```

```css
.cut-middle { display: block; overflow: hidden; white-space: pre; }
.cut-middle .start {
  display: inline-block; vertical-align: top; overflow: hidden; text-overflow: ellipsis;
  max-width: calc(100% - var(--end, 0px)); min-width: 1px; /* at 0 wide, it would drop out of copies */
}
.cut-middle .end { display: inline-block; } /* a ResizeObserver sees no size change on an inline box */
```

```js
// The start gets what the end leaves; measured again when the web font arrives
const ends = new ResizeObserver((entries) => {
  for (const { target } of entries) target.parentElement.style.setProperty("--end", `${Math.ceil(target.getBoundingClientRect().width)}px`);
});
for (const end of document.querySelectorAll(".cut-middle .end")) ends.observe(end);
```

- Names that share nothing keep their last 24 characters whole: the extension and the version. A path keeps its last folder and file name: split at `text.lastIndexOf("/", text.lastIndexOf("/") - 1) + 1`.
- Splitting by graphemes never cuts an emoji or an accented letter in two.
- The parts stay inline, so a copy gives the name without a break; flex items would add a line break at the split. Screen readers hear a pause at the split, which the link's `aria-label` removes. Find in page matches each part, but not a search that runs across the split.

### Numbers checked by eye: keep both ends

Account and card numbers, keys and hashes are checked by their first and last groups. Keep both ends and drop whole groups from the middle, never half a group:

```html
<span class="keep-ends"><span class="head">FR76 3000</span><span class="middle"> 6000 0112 3456 7890 </span><span class="tail">189</span></span>
```

```css
.keep-ends { display: block; overflow: hidden; white-space: pre; font-variant-numeric: tabular-nums; }
.keep-ends .middle { /* groups that don't fit wrap out of sight */
  display: inline-block; vertical-align: top; height: 1lh; overflow: hidden; white-space: pre-wrap;
  max-width: calc(100% - var(--ends, 0px)); min-width: 1px; /* at 0 wide, it would drop out of copies */
}
.keep-ends[data-cut] .tail::before { content: " … " / ""; } /* seen, not read: the groups are all there for screen readers */
```

```js
// The middle gets what both ends leave, and "…" shows only while groups are hidden
const fitEnds = new ResizeObserver((entries) => {
  for (const { target } of entries) {
    const root = target.closest(".keep-ends"), [head, middle, tail] = root.children;
    const fit = () => root.style.setProperty("--ends", `${Math.ceil(head.getBoundingClientRect().width + tail.getBoundingClientRect().width)}px`);
    fit();
    root.toggleAttribute("data-cut", middle.scrollHeight > middle.clientHeight + 1);
    fit(); // again: the "…" widened the tail
  }
});
for (const root of document.querySelectorAll(".keep-ends")) { fitEnds.observe(root); fitEnds.observe(root.querySelector(".middle")); }
```

The space that opens the middle lets its first group leave the line too, so a narrow box shows `FR76 3000 … 189` rather than a sliver of `6000`. The spaces live inside the spans and the parts stay inline, so a copy gives the number exactly as written, and the hidden groups are still in the page for find in page and screen readers. Where people copy the number to pay or paste it elsewhere, add a copy button beside it all the same.

### Exact figures: never an ellipsis

An amount, a balance, a metric or a date cut by an ellipsis changes its meaning. When room runs out, step the size down a little, then switch to a compact format, and keep the exact figure readable:

```js
const exact = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" });
const compact = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", notation: "compact", maximumFractionDigits: 1 });
// exact.format(128350) "€128,350.00" (add maximumFractionDigits: 0 for whole amounts); compact.format(128350) "€128.4K"
```

```html
<span class="figure"><span class="exact">€128,350</span><span class="compact" aria-hidden="true">€128.4K</span></span>
```

```css
.figures { container: figures / inline-size; } /* the card or the column: every figure in it switches together */
.figure { font-variant-numeric: tabular-nums; white-space: nowrap; }
.figure .compact { display: none; }
@container figures (width < 16rem) { .figure { font-size: 0.9em; } }
@container figures (width < 12rem) {
  .figure .exact { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } /* still read and copied */
  .figure .compact { display: inline; }
}
```

Figures in one row or column share a container, so they all switch at once and stay comparable. Short dates follow the same path (`dateStyle: "medium"`, then `"short"`). Show the exact figure in [a tooltip](#tooltips-only-for-what-is-cut) while the compact one shows: the exact text counts as cut once it is visually hidden.

## Rows That Scroll: Fade Only Where More Waits

A tab strip, a row of filters or a long menu that doesn't fit should scroll, with each item whole, and say where more waits: a fade on an edge only while content lies past it, gone once the scroll reaches that end. Never cut every tab into half-words, and never leave a fade over an end that has been reached.

```html
<ui-tabs default-value="paid">
  <ui-scroll-area class="strip">
    <ui-scroll-area-viewport>
      <ui-scroll-area-content>
        <ui-tabs-list aria-label="Invoices">
          <ui-tabs-tab value="all"><button type="button">All invoices</button></ui-tabs-tab>
          <!-- … -->
        </ui-tabs-list>
      </ui-scroll-area-content>
    </ui-scroll-area-viewport>
    <ui-scroll-area-scrollbar orientation="horizontal"><ui-scroll-area-thumb></ui-scroll-area-thumb></ui-scroll-area-scrollbar>
    <button class="strip-arrow" data-to="start" type="button" tabindex="-1" aria-hidden="true">‹</button>
    <button class="strip-arrow" data-to="end" type="button" tabindex="-1" aria-hidden="true">›</button>
  </ui-scroll-area>
  <!-- ui-tabs-panel … -->
</ui-tabs>
```

```css
.strip { position: relative; }
.strip [data-slot="tabs-list"] { display: flex; width: max-content; } /* one row, as wide as its tabs */
.strip [data-slot="tabs-tab"] { white-space: nowrap; } /* the button inside each ui-tabs-tab */
.strip [data-slot="scroll-area-scrollbar"] { display: none; } /* its presence hides the browser's bar */
.strip [data-slot="scroll-area-viewport"] {
  --scroll-area-overflow-x-start: inherit; --scroll-area-overflow-x-end: inherit; /* set on the root by UI SDK */
  --fade-start: min(48px, var(--scroll-area-overflow-x-start)); --fade-end: min(48px, var(--scroll-area-overflow-x-end));
  mask-image: linear-gradient(to right, transparent, #000 var(--fade-start), #000 calc(100% - var(--fade-end)), transparent);
  scroll-padding-inline: 48px; /* a focused or selected tab stops clear of the fades */
}
.strip [data-slot="scroll-area-viewport"]:dir(rtl) {
  mask-image: linear-gradient(to left, transparent, #000 var(--fade-start), #000 calc(100% - var(--fade-end)), transparent);
}
.strip-arrow {
  position: absolute; inset-block: 0; margin-block: auto; height: 28px; width: 28px; border-radius: 999px;
  display: grid; place-items: center; border: 0; background: var(--surface); color: inherit;
}
.strip-arrow[data-to="start"] { inset-inline-start: 0; }
.strip-arrow[data-to="end"] { inset-inline-end: 0; }
.strip-arrow:dir(rtl) { scale: -1 1; }
.strip[data-at-x-start] .strip-arrow[data-to="start"], .strip[data-at-x-end] .strip-arrow[data-to="end"] { display: none; }
@media (hover: none) { .strip-arrow { display: none; } } /* a finger scrolls the row */
```

```js
const behavior = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
for (const strip of document.querySelectorAll(".strip")) {
  const viewport = strip.querySelector('[data-slot="scroll-area-viewport"]');
  for (const arrow of strip.querySelectorAll(".strip-arrow")) {
    arrow.addEventListener("click", () => {
      const sign = (arrow.dataset.to === "end" ? 1 : -1) * (getComputedStyle(viewport).direction === "rtl" ? -1 : 1);
      viewport.scrollBy({ left: sign * viewport.clientWidth * 0.8, behavior: behavior() });
    });
  }
  // The selected tab stays whole and clear of the fades, now and after each change
  const reveal = () => strip.querySelector('[data-slot="tabs-tab"][data-selected]')?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: behavior() });
  strip.closest("ui-tabs").addEventListener("valuechange", () => requestAnimationFrame(reveal));
  reveal();
}
```

- The arrows are for the pointer: a mouse wheel scrolls vertically, and Shift + wheel is something few people know. They stay out of the tab order and away from screen readers, because the arrow keys already move along the tabs, and the browser keeps the focused tab in view, clear of the fades thanks to `scroll-padding-inline`.
- A row of actions is not a tab strip: a toolbar moves what doesn't fit into a "More" menu ([below](#other-overflows)).

**Long labels in a menu** fade into the row instead of ending in ellipses of different lengths, which keeps the menu's rhythm. Fade only labels that are cut, so a label that just fits keeps its last letters:

```css
.menu-label { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; }
.menu-label[data-cut] { mask-image: linear-gradient(to left, transparent, #000 2em); }
.menu-label[data-cut]:dir(rtl) { mask-image: linear-gradient(to right, transparent, #000 2em); }
```

```js
const isCut = (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
const labels = new ResizeObserver((entries) => { for (const { target } of entries) target.toggleAttribute("data-cut", isCut(target)); });
for (const label of document.querySelectorAll(".menu-label")) labels.observe(label);
```

## Tooltips Only for What Is Cut

A tooltip that repeats a name already shown in full is noise. Open one only when the text is cut, above the text, starting where the text starts, so it covers neither the text nor the next row:

```html
<ui-tooltip type="label" delay="500" class="when-cut">
  <ui-tooltip-trigger><a class="row" href="/customers/42"><span class="name">Lindqvist &amp; Abernathy-Okonkwo Holdings</span></a></ui-tooltip-trigger>
  <ui-tooltip-content side="top" align="start">Lindqvist &amp; Abernathy-Okonkwo Holdings</ui-tooltip-content>
</ui-tooltip>
```

```css
.row { display: flex; min-width: 0; }
.row .name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@media (hover: none) { /* no hover on touch: let names wrap to two lines; the detail view has the rest */
  .row .name { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
}
```

```js
// isCut as above
for (const tooltip of document.querySelectorAll("ui-tooltip.when-cut")) {
  const text = tooltip.querySelector(".name, .label, .exact, .text"); // a name, a button label, a figure, a status word
  tooltip.querySelector("ui-tooltip-content").anchor = text; // line up with the text, not the row's padding
  tooltip.addEventListener("openchange", (event) => { if (event.detail.value && !isCut(text)) event.preventDefault(); });
}
```

- `type="label"` because the tooltip repeats the name: screen readers already read the whole text, which is still in the page.
- Timing: about half a second before the first, so a passing pointer opens nothing, then none for the next ones: once one is open, moving to the next cut name opens its tooltip at once (UI SDK groups tooltips by itself). Keyboard focus opens it at once too. UI SDK flips and shifts the tooltip to stay in the window.
- On touch there is no hover: wrap to two lines as above, or open the detail view on tap.

## Other Overflows

**Breadcrumbs.** When the path doesn't fit, keep the first level and the last two, and put the levels between them in a menu, instead of cutting every crumb:

```html
<nav class="crumbs" aria-label="Breadcrumb">
  <ol>
    <li><a href="/">Billing</a></li>
    <li class="crumbs-more">
      <ui-menu>
        <ui-menu-trigger><button type="button" aria-label="More levels">…</button></ui-menu-trigger>
        <ui-menu-content><!-- a ui-menu-item with a link for each middle level --></ui-menu-content>
      </ui-menu>
    </li>
    <li class="crumbs-middle"><a href="/customers">Customers</a></li>
    <li class="crumbs-middle"><a href="/customers/acme">Acme Corporation</a></li>
    <li><a href="/customers/acme/invoices">Invoices</a></li>
    <li><a aria-current="page">INV-2026-001042</a></li>
  </ol>
</nav>
```

```css
.crumbs ol { display: flex; min-width: 0; list-style: none; margin: 0; padding: 0; white-space: nowrap; }
.crumbs li + li::before { content: "/"; margin-inline: 0.5em; opacity: 0.5; }
.crumbs .crumbs-more, .crumbs[data-collapsed] .crumbs-middle { display: none; }
.crumbs[data-collapsed] .crumbs-more { display: list-item; }
.crumbs[data-collapsed] li:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; } /* last resort; expanded, the path overflows so it can be measured */
```

```js
for (const nav of document.querySelectorAll(".crumbs")) {
  const list = nav.querySelector("ol");
  let full = 0; // the path's width with every level shown, measured while they are
  new ResizeObserver(() => {
    if (!nav.hasAttribute("data-collapsed")) full = list.scrollWidth;
    nav.toggleAttribute("data-collapsed", full > nav.clientWidth);
  }).observe(nav);
}
```

**Toolbars** don't scroll well. Move the actions that don't fit, from the end, into a "More" menu:

```js
// bar: the toolbar; items: its actions in order; more: the "More" item; menuItems: the same actions in its menu
function overflowToMore(bar, items, more, menuItems) {
  const style = getComputedStyle(bar);
  const gap = parseFloat(style.columnGap) || 0;
  const padding = parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd);
  // ui-toolbar-button and ui-menu are display: contents, so measure what they hold; measured once, everything shown
  const width = (el) => { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect().width; };
  const widths = items.map(width), moreWidth = width(more);
  const menu = menuItems[0].parentElement;
  // The arrow keys would stop on a hidden item, so what leaves is taken out and put back in its place
  const place = (list, parent, end, shows) => list.forEach((el, i) => {
    if (!shows(i)) el.remove();
    else if (!el.isConnected) parent.insertBefore(el, list.slice(i + 1).find((e) => e.isConnected) ?? end());
  });
  let last;
  new ResizeObserver(() => {
    const room = bar.clientWidth - padding;
    let shown = items.length;
    if (widths.reduce((sum, w) => sum + w + gap, -gap) > room) {
      let used = moreWidth;
      shown = 0;
      while (shown < items.length && used + gap + widths[shown] <= room) used += gap + widths[shown++];
    }
    if (shown === last) return;
    last = shown;
    place(items, bar, () => (more.isConnected ? more : null), (i) => i < shown);
    place(menuItems, menu, () => null, (i) => i >= shown);
    place([more], bar, () => null, () => shown < items.length);
  }).observe(bar);
}
```

**Avatar stacks** stop at a few faces and a count, with a name for the whole group:

```html
<div class="avatars" role="group" aria-label="7 people: Ana Ruiz, Bo Chen, Cyril Petit and 4 more">
  <ui-avatar aria-hidden="true">…</ui-avatar><ui-avatar aria-hidden="true">…</ui-avatar><ui-avatar aria-hidden="true">…</ui-avatar>
  <span class="avatars-more" aria-hidden="true">+4</span>
</div>
```

**Previews** (card descriptions, comment snippets) stop at a fixed number of lines, with "Show more" only when something is hidden:

```css
.preview:not([data-open]) { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
```

```js
// isCut as above; the button sits right after its preview: <button class="show-more" type="button" aria-expanded="false" hidden>Show more</button>
for (const preview of document.querySelectorAll(".preview")) {
  const button = preview.nextElementSibling;
  new ResizeObserver(() => { if (!preview.hasAttribute("data-open")) button.hidden = !isCut(preview); }).observe(preview);
  button.addEventListener("click", () => {
    const open = preview.toggleAttribute("data-open");
    button.setAttribute("aria-expanded", open);
    button.textContent = open ? "Show less" : "Show more";
  });
}
```

**Long links and unbroken strings** wrap inside their box instead of widening the card or the column: `overflow-wrap: anywhere`, with `min-width: 0` on the flex or grid child ([states.md](states.md#surviving-real-content)).

**Other languages.** Check with the longest real translation. In right-to-left text the ellipsis follows the reading direction by itself (`text-overflow` works on the inline end). When code shortens text, cut by graphemes (`Intl.Segmenter`, as in `splitPoints`), never by `slice` on a raw index: that can split a multi-part emoji or a letter and its accent.

## Check

- At the narrowest width, in the narrowest panel, with the longest real data and translation: nothing overlaps, secondary parts gave way before any name was cut, and no figure ends in an ellipsis.
- Similar names stay tell-apart; numbers checked by eye keep both ends and whole groups; copying, find in page and a screen reader give the full text.
- Fades show only where more waits and vanish at each end; the selected tab is whole and clear of them; the arrows work with a mouse, and a finger scrolls the row.
- Tooltips open only on cut text, above it, at once for the next one; touch has another way to the full text.
- Right to left, reduced motion and keyboard: checked.

# App UI Patterns

Split views, sidebars, tabs, lists and panels: the parts of a product people stare at all day.

## Draggable Split View

UI SDK's `Resizable` ([ui-sdk.md](ui-sdk.md)) brings the drag, the arrow keys, the limits, the separator role, a hit area wider than the line, no text selection during a drag, and a double-click that resets the handle. Add what makes it pleasant:

```vue
<Resizable v-model:layout="layout" auto-save-id="inbox" @layout-commit="snap">
  <ResizablePanel :min-size="15" :default-size="30" collapsible collapsed-size="48px">…</ResizablePanel>
  <ResizableHandle aria-label="Resize mailbox list" />
  <ResizablePanel :min-size="30">…</ResizablePanel>
</Resizable>
```

```ts
const SNAPS = [25, 50, 75], REACH = 3
function snap(next: number[], { reason }: { reason: string }) {
  if (reason !== "drag") return // keys and double-clicks already land where they should
  const near = SNAPS.find((s) => Math.abs(s - next[0]) <= REACH)
  if (near !== undefined) layout.value = [near, 100 - near]
}
```

- **Snap on release, only when close.** Nobody should have to land on a perfect half by hand, and any other position stays reachable.
- **Remember the size** with `auto-save-id`. Restoring someone's layout is the cheapest delight there is.
- **Collapse instead of a separate toggle**: `collapsible` lets the panel fold to `collapsed-size` by dragging past its minimum, by Enter or by a double-click on the handle.
- **Style the handle by state**: `[data-slot="resizable-handle"]:is([data-hovering], [data-dragging])` thickens or tints the line. Keep the line 1px; the hit area is already wider.
- Never animate the panels during a drag: they follow the pointer exactly.

With no dependency allowed: a grid with `grid-template-columns: var(--pos) 1px 1fr`, a handle with `role="separator"`, `tabindex="0"`, `aria-valuenow`, pointer capture, `user-select: none` and `touch-action: none`, arrow keys in steps of 5, and the same snap on `lostpointercapture`.

---

## Collapsing a Panel That Holds Text

Animating the width of a box with text in it rewraps every line on every frame. Give the content its final width and let the panel uncover it. With UI SDK's `Collapsible`, the panel measures itself; keep it in a flex row, so that its open width is its content's:

```css
[data-slot="collapsible-panel"].sidebar {
  width: var(--collapsible-panel-width);
  overflow: hidden;
  transition: width 200ms var(--ease-out);
  &:is([data-starting-style], [data-ending-style]) { width: 0; }
}
.sidebar .inner { width: 248px; } /* the text never rewraps */
```

The closed panel leaves the tab order by itself. A hand-made panel needs `inert` while closed, or Tab walks through invisible links. Height works the same way with `--collapsible-panel-height`, and Accordion with `--accordion-panel-height`.

---

## Sidebar Alignment

Line section headers up with the **icons**, not with the edge of the hover box. The hover background is invisible most of the time, so the icons are the edge the eye actually sees.

```css
.sidebar { --item-x: 8px; padding: 8px; }
.sidebar .item { padding-inline: var(--item-x); border-radius: 6px; }
.sidebar .section-title { padding-inline: var(--item-x); } /* same inset as the icon */
```

If the icon has empty space inside its viewBox, align to the visible stroke.

---

## Tabs

**Put the count in the tab.** Nobody should have to click to find out whether anything is there: `Open 12`, `Archived 0`. Use `tabular-nums`, keep the count quieter than the label, and reserve its space while it loads.

**Make the switch visible.** Content that swaps in place is easy to miss. UI SDK's `TabsIndicator` measures the selected tab; move the pill with its variables, and slide the new panel a few pixels in the direction of travel:

```css
[data-slot="tabs-list"] { position: relative; }
[data-slot="tabs-indicator"] {
  position: absolute;
  left: var(--active-tab-left); top: var(--active-tab-top);
  width: var(--active-tab-width); height: var(--active-tab-height);
  border-radius: 6px; background: var(--surface-raised);
  transition: left 180ms var(--ease-out), width 180ms var(--ease-out);
  &:not([data-visible]) { opacity: 0; }
  &[data-activation-direction="none"] { transition: none; } /* first placement */
}

[data-slot="tabs-panel"] {
  transition: opacity 160ms var(--ease-out), translate 160ms var(--ease-out);
  &[data-starting-style] { opacity: 0; }
  &[data-activation-direction="right"][data-starting-style] { translate: 8px 0; }
  &[data-activation-direction="left"][data-starting-style] { translate: -8px 0; }
  &[data-ending-style] { display: none; } /* the old one leaves at once */
}

@media (prefers-reduced-motion: reduce) {
  [data-slot="tabs-panel"][data-starting-style] { translate: 0; }
}
```

The tab text sits above the pill: give the tabs `position: relative; z-index: 1`. Keep it short and subtle. Not every list needs it: skip the panel slide for tabs switched dozens of times an hour.

**Keep the tab in the URL** when people share or come back to it: bind the value to a query parameter ([navigation.md](navigation.md)).

---

## Toolbars Belong to What They Act On

Search, filter, sort and "New" act on the list, so they sit with the list, not on the tab row. Placed beside the tabs, they look as if they apply to every tab. Test: if changing tab changes what the control does, it belongs inside the tab's content.

---

## Lists

### Numbers that jump when the scrollbar appears

When a list outgrows its box, a classic scrollbar takes its width and every right-aligned number shifts sideways. Reserve the space up front:

```css
.list { overflow-y: auto; scrollbar-gutter: stable; }
```

macOS overlay scrollbars hide this bug. Test with "Show scroll bars: Always".

### File names: truncate in the middle

The end holds the extension and the version, which is what tells two files apart. CSS has no middle ellipsis, so split the name:

```html
<span class="file-name" title="report-2026-final-v2.pdf">
  <span class="start">report-2026-fi</span><span class="end">nal-v2.pdf</span>
</span>
```

```css
.file-name { display: flex; min-width: 0; white-space: pre; }
.file-name .start { overflow: hidden; text-overflow: ellipsis; }
.file-name .end { flex-shrink: 0; } /* the last 10 characters */
```

---

## Locked Actions: "Not Yet"

Don't make people guess why an action is unavailable. A small shake says "not yet" without interrupting:

```css
@keyframes shake {
  25% { translate: -3px 0; }
  50% { translate: 3px 0; }
  75% { translate: -2px 0; }
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .locked:hover { animation: shake 280ms cubic-bezier(0.22, 1, 0.36, 1); }
}
```

The shake says *no*; it can't say *why*. Pair it with the reason, in a `Tooltip` or inline text ("Add a title first"). Give UI SDK's `Button` `disabled` and `focusable-when-disabled` (or use `aria-disabled="true"` and block the action in the handler), so keyboard users can still reach the button and its explanation. Style it with `[data-disabled]`. On touch, play the shake on tap.

Shake an inner element if the button sits at the edge of a tight layout: when the hovered box itself moves, the pointer can slip off it and restart the animation.

# Overlays

Dialogs, menus, popovers, tooltips, sheets and toasts: everything that sits on top.

## Pick the Lightest One

| Need | Use |
| --- | --- |
| A hint about a control | Tooltip |
| A few actions, tied to a button | Menu (a value to choose is a select: [controls.md](controls.md#select-or-menu)) |
| A small form or details, page still usable | Popover |
| A decision that blocks everything else | Dialog |
| Long content or a form, on a phone | Sheet |
| "Done", with Undo | Toast |
| Something the person must fix | Inline message, not an overlay |
| More than one screen of work | A page with its own URL |

Opening an overlay from an overlay is a sign that the first should have been a page.

## Build Them on UI SDK

Each row of the table is a UI SDK part: `Tooltip`, `Menu`, `Popover`, `Dialog`, `AlertDialog`, `Drawer`, `Toast` ([ui-sdk.md](ui-sdk.md)). They bring focus, Escape, the inert page, scroll lock, placement and the motion attributes; the rules below are what they leave to you. In a project that already has another library, use its equivalents and keep the rules.

A destructive action from a row menu, confirmed and run without closing early. One menu and one dialog serve every row; the dialog learns which member through its payload:

```vue
<script setup lang="ts">
// imports: shallowRef from "vue"; Menu parts from "@ui-sdk/vue/menu"; AlertDialog parts and
// createAlertDialogController from "@ui-sdk/vue/alert-dialog"
const removeDialog = createAlertDialogController<Member>()
const MemberDialogContent = AlertDialogContent<Member>
// The row's trigger leaves with the row: after a removal, focus goes to a neighbour
const tableEl = shallowRef<HTMLElement | null>(null)
const focusAfter = shallowRef<HTMLElement | "trigger">("trigger")
function ask(m: Member) {
  focusAfter.value = "trigger" // Cancel and Escape return to the trigger
  removeDialog.open({ payload: m })
}
async function remove(m: Member) {
  const row = document.querySelector(`[data-member="${m.id}"]`) // find the neighbour before the row goes
  const next = (row?.nextElementSibling ?? row?.previousElementSibling)?.querySelector<HTMLElement>("[data-slot=menu-trigger]")
  await removeMember(m) // a rejection keeps the dialog open, with state.error
  focusAfter.value = next ?? tableEl.value ?? "trigger" // the table itself (tabindex="-1") when no row is left
}
</script>

<template>
<Menu> <!-- in each row: <tr :data-member="member.id"> -->
  <MenuTrigger :aria-label="`Actions for ${member.name}`">…</MenuTrigger>
  <MenuContent>
    <MenuItem value="role">Change role…</MenuItem>
    <MenuSeparator />
    <MenuItem value="remove" @select="ask(member)">Remove…</MenuItem>
  </MenuContent>
</Menu>

<AlertDialog :controller="removeDialog" pending-announcement="Removing member">
  <AlertDialogBackdrop />
  <MemberDialogContent v-slot="{ state }" :final-focus="focusAfter">
    <AlertDialogTitle>Remove {{ state.payload?.name }}?</AlertDialogTitle>
    <AlertDialogDescription>They lose access to every project at once. This can't be undone.</AlertDialogDescription>
    <AlertDialogClose>Cancel</AlertDialogClose>
    <AlertDialogClose value="confirm" data-agent-confirm="Removes this member from the team"
      @action="() => remove(state.payload!)">
      Remove member
    </AlertDialogClose>
  </MemberDialogContent>
</AlertDialog>
</template>
```

- `@action` returning a Promise keeps the dialog open and the button pending until it settles; a rejection stays in `state.error` for an inline message and "Try again". Close and show the toast only on success.
- The trigger that opened the dialog leaves with its row, so `final-focus` points at a neighbour after a removal, and stays `"trigger"` for Cancel and Escape.
- `data-agent-confirm` goes on the control that does the harm (the confirm button), not on the menu item that only opens the question, or an agent asks the person twice.
- `presentation="auto"` on `Dialog` shows a sheet on small touch screens and a centred dialog elsewhere. Style `[data-presentation="sheet"]` without the centred translation.

## Without a Dependency

`<dialog>` and `popover` sit in the top layer, above every `z-index` and `overflow: hidden`.

```html
<button popovertarget="filters">Filters</button>
<div id="filters" popover>…</div>
```

That alone gives opening, closing on Escape or an outside click, and focus back on the button. It gives no role and no arrow keys: a real menu still needs both, which is the point where the library pays for itself.

### Placement

UI SDK places its popups and writes `--available-height` and `--transform-origin`. By hand: open towards the free side, keep 8px from the window's edge, and cap the height so that long content scrolls inside:

```css
@supports (position-area: bottom) {
  #filters {
    margin: 6px 0 0;
    position-area: bottom span-right;
    position-try-fallbacks: flip-block, flip-inline;
  }
}
#filters { max-height: min(60dvh, 420px); overflow-y: auto; overscroll-behavior: contain; }
```

Where anchor positioning is missing, use the project's positioning helper or a few lines with `getBoundingClientRect()`.

**Animate from the side it landed on.** A popup that opens below its trigger slides down out of it; flipped above because the window ran out of room, the same animation would slide it towards the trigger instead of out of it.

- With UI SDK, the content carries `data-side` (`top`, `right`, `bottom`, `left`), the side it ended up on after flipping. Key the starting offset to it: `[data-side="top"][data-starting-style] { translate: 0 4px; }`.
- With native anchor positioning, an anchored container query reports the fallback the browser chose:

```css
#filters { container-type: anchored; } /* the positioned popup */
#filters > .inner { /* the query styles what is inside the popup, never the popup itself */
  --from: 0 -4px; /* opened below: comes down from the trigger */
  animation: pop-in 140ms var(--ease-out);
}
@container anchored(fallback: flip-block) {
  #filters > .inner { --from: 0 4px; } /* flipped above: comes up from the trigger */
}
@keyframes pop-in { from { opacity: 0; translate: var(--from); } }
```

  Wrap the popup's content in one element and animate that. The flipped direction applies from the first frame; browsers without these queries keep the default offset, which is harmless.

## Dialogs

- UI SDK's `Dialog`, or `showModal()` by hand: the page behind becomes inert, and focus goes in and comes back on its own.
- Put first focus on the first field, or on the least harmful button when something will be destroyed.
- The title asks or says what happens ("Delete 3 invoices?") and the button repeats the verb ("Delete invoices"). "Are you sure?" with Yes and No makes people read twice.
- A dialog closes on Escape and on a click outside, unless there is unsaved input: set `dismissible` to false while the form is dirty, and answer `@dismiss-attempt` by asking or keeping a draft. An `AlertDialog` never closes on an outside click, which is right for a confirmation.
- A blurred page behind the dialog goes on `DialogBackdrop` (or `::backdrop`), never on the panel or a pseudo-element inside it that fades ([performance.md](performance.md#blur-on-its-own-layer)).
- The page behind must not scroll, and must not jump sideways either. Hiding the scrollbar to lock the page gives its width back (about 15px with classic scrollbars, on Windows or with macOS set to always show them), so centred content shifts the moment the dialog opens.
  - UI SDK's modal parts already reserve the space while they lock (`scrollbar-gutter: stable`, or padding where unsupported) and set `--scrollbar-width` on `<html>` until they close. Nothing to add.
  - By hand, reserve it before you need it:
    ```css
    html { scrollbar-gutter: stable; }
    html:has(dialog:modal) { overflow: hidden; }
    ```
    On a page shorter than the window this leaves an empty strip where the scrollbar would be. That is usually the better trade, since the same rule stops the jump between short and long pages too.
  - Fixed bars (a header with `right: 0`) can still move, because they follow the window, not the page. Open a dialog with classic scrollbars on; if the header's right-hand items move, pad them with `padding-inline-end: var(--scrollbar-width, 0px)` (UI SDK's variable, or one you set while locking).
  - Overlay scrollbars (macOS default, phones) take no room, so the jump never shows on most designers' machines. Test with classic scrollbars.
- On a phone, dock it at the bottom, within reach of the thumb, with the actions above the keyboard: `Drawer`, or `presentation="auto"`.

## Menus

- Open on press, highlight at once, no hover delay. Arrow keys, Home, End, Escape and typing a first letter all work; `Menu` does all of it.
- The trigger of an open menu keeps a pressed look (`[data-open]`), so people see which row it belongs to.
- Order by use, and put the destructive action last, behind a separator.
- Show shortcuts on the right and mark what opens a dialog with "…".
- **Blink the chosen item before closing**, as macOS does: off for 90ms, on for 90ms, then close. It confirms the click landed on the right row; most web menus vanish on the same frame. With UI SDK's `Menu`, returning a Promise from `@action` keeps the menu open and puts `data-pending` on the item until it settles, so the blink is a wait and one keyframe:

```ts
const blink = () => new Promise((resolve) => setTimeout(resolve, 180))
const onAction = (value: string) => blink().then(() => run(value)) // the menu closes once this settles
```

```css
[data-slot="menu-item"][data-pending] { animation: menu-blink 180ms steps(1, start); }
@keyframes menu-blink { from, 49.9% { background-color: transparent; color: inherit; } } /* off, then back on */
```

  Keep it under 200ms, for pointer and Enter alike. Skip it in a command palette, where Enter runs at once, and for an action that is itself slow: its own pending state is the feedback.
- Keep an unavailable item visible and say why. An item that comes and goes makes people doubt their memory.
- Submenus: the pointer travels diagonally and crosses other items on its way. `MenuSub` already allows for it; by hand, leave 100–200ms of grace.

## Tooltips

- They name or add a shortcut. Nothing essential, nothing clickable: touch users never see them.
- On text that may be cut (a name, a label reduced to an icon), open only while it is cut, above the text and aligned with its start ([overflow.md](overflow.md#tooltips-only-for-what-is-cut)).
- About 500ms before the first, none for its neighbours (`Tooltip` marks those with `data-instant`: no transition). Show on keyboard focus too.
- Link it with `aria-describedby`, or use the same text as `aria-label` if it is the button's only name.
- Escape hides it, and the pointer can move onto it without it closing.

## Toasts

- For confirmations and Undo. An error that needs action stays beside its cause.
- One `ToastRegion` on screen, three visible at most, the newest nearest to the edge.
- Around 5 seconds, longer with more text. The timer pauses on hover, on focus and while the tab is hidden.
- Reachable from the keyboard, and the same action exists somewhere else for those who miss it.
- Don't confirm what people can already see. If the row moved, the row is the confirmation.

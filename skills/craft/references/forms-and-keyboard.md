# Forms, Focus and Keyboard

Where polish is felt most by people who use a product every day.

## Focus Rings

Never remove an outline without replacing it. `:focus-visible` shows the ring to keyboard users without showing it on mouse clicks, so there is no aesthetic reason left to remove it.

```css
:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 2px;
}
```

- Use `outline`, not `box-shadow`: shadows disappear in Windows high-contrast mode. If you do use a shadow ring, keep `outline: 2px solid transparent` beside it.
- The ring needs 3:1 contrast against what surrounds it, in both themes.
- Don't transition it. Focus moves as fast as the Tab key.
- An ancestor with `overflow: hidden` clips the ring. Use a negative offset there.

## Use the Real Element, or the Library Part

A `<button>` brings focus, Enter, Space, disabled handling and a screen reader role for free. A clickable `<div>` brings none of them. For anything past a link or a plain button, the UI SDK part ([ui-sdk.md](ui-sdk.md)) brings the rest.

| Need | Use |
| --- | --- |
| Goes to a URL | `<a href>`, so middle-click and "copy link" work |
| Does something | UI SDK `Button` (pending state for async work, below), or `<button type="button">` (the default type submits the form) |
| Modal | `Dialog` or `AlertDialog` ([overlays.md](overlays.md)) |
| On or off, one of a few, several, commands | Switch, checkbox, segmented control, radios, select or menu: [controls.md](controls.md) says which |
| Combobox, tabs, slider | The UI SDK part of the same name, or the component library the project already has |
| No dependency allowed | `<dialog>` with `showModal()`, `<select>`, `<details>`, `popover`; nothing hand-rolled past those |

Don't hand-roll comboboxes and menus. Arrow keys, typeahead and focus return take far longer than they look.

### A whole card that can be clicked

A card holds headings and paragraphs, which a `<button>` can't contain. Keep one real button or link, in the heading, and stretch it over the card:

```html
<article class="card">
  <h3><button type="button">Team plan</button></h3>
  <p>Up to 20 people.</p>
</article>
```

```css
.card { position: relative; }
.card h3 button { all: unset; cursor: pointer; }
.card h3 button::after { content: ""; position: absolute; inset: 0; border-radius: inherit; }
.card:has(h3 button:focus-visible) { outline: 2px solid var(--ring); outline-offset: 2px; }
.card :is(a, button):not(h3 *) { position: relative; z-index: 1; } /* other actions stay clickable */
```

### Focus management

- Opening a dialog moves focus inside it; closing returns focus to the trigger.
- Deleting a list item moves focus to the next one, otherwise it falls back to the top of the page.
- Icon-only buttons need an `aria-label` naming the action ("Delete invoice"), and the icon gets `aria-hidden`.
- Announce async results that appear away from focus: `announce()` from `@ui-sdk/core`, or a `role="status"` region that exists before its text changes ([accessibility.md](accessibility.md)).

---

## Form Fields

UI SDK's `Field` wires the label, the description and the error to the control (`id`, `for`, `aria-describedby`, `aria-invalid`), so none of them is written by hand:

```vue
<form @submit.prevent="save">
  <Field name="email">
    <FieldLabel>Work email</FieldLabel>
    <Input type="email" required autocomplete="email" spellcheck="false" />
    <FieldDescription>We send receipts here.</FieldDescription>
    <FieldError match="valueMissing">Enter your work email.</FieldError>
    <FieldError match="typeMismatch">Enter an address like name@company.com.</FieldError>
  </Field>
  <Button type="submit">Save</Button>
</form>
```

Imports come from `@ui-sdk/<framework>/field`, `/input` and `/button`. Angular writes the same parts as attributes (`<div uiField>`, `<label uiFieldLabel>`, `<input uiInput>`), web components as `<ui-field>`, `<ui-field-label>`, `<ui-input>`. `Textarea`, `Select`, `Checkbox`, `Switch` and `RadioGroup` go inside a `Field` the same way. A server error: pass `invalid` to the field and show the message in `FieldError`, then return `invalid` to `undefined` when the user edits.

Style states through the attributes every part of the field shares: `[data-slot="field"][data-invalid]`, `data-focused`, `data-disabled`. The label turns red with its control without a class kept in sync.

```css
[data-slot="input"] { font-size: 1rem; }
@media (min-width: 40rem) and (pointer: fine) { [data-slot="input"] { font-size: 0.875rem; } }
```

With no dependency allowed: `<label for>`, the input, and a message tied to it by `aria-describedby`, with `aria-invalid="true"` only while there is an error.

- **Visible label, always.** A placeholder vanishes exactly when the user needs it.
- **16px minimum on mobile.** iOS Safari zooms the page when focusing anything smaller. Fix the font size; never disable zoom.
- **`autocomplete` on everything the browser knows**: `name`, `email`, `tel`, `street-address`, `one-time-code`, `current-password`, `new-password`. UI SDK passes native attributes through to the `<input>`.
- **The right keyboard.** Numeric codes: `inputmode="numeric"` with `type="text"`, or `OtpInput` for one-time codes. Quantities: `NumberInput`, not `type="number"`, which drops leading zeros and changes on scroll.
- **A stepper is one control.** The value and its two buttons share one outline, the field's own, so they read as one thing to set, not three buttons in a row. The buttons are ghosts inset in that box, with corners concentric to it, and the whole box takes the focus ring when the value has focus. No press scale: people press it several times in a row. Extend the buttons' hit area up and down only, so it never covers the value:

  ```css
  [data-slot="number-input-group"] {
    display: inline-flex; align-items: center; box-sizing: border-box; height: 40px; padding: 3px; /* hugs its value and buttons */
    border: 1px solid var(--input); border-radius: 10px; background: var(--background);
  }
  [data-slot="number-input-group"]:has(input:focus-visible) { outline: 2px solid var(--ring); outline-offset: 1px; }
  [data-slot="number-input-group"] button {
    position: relative; display: grid; place-items: center; width: 32px; height: 32px;
    border: 0; border-radius: 6px; /* 10 − (1 + 3) */ background: transparent; color: var(--muted-foreground);
  }
  [data-slot="number-input-group"] button::before { content: ""; position: absolute; inset: -4px 0; } /* 40px to hit */
  [data-slot="number-input-group"] button:active { scale: 1; }
  [data-slot="number-input-group"] button:disabled { opacity: 0.4; }
  [data-slot="number-input-group"] input {
    width: 2.5rem; height: 32px; padding: 0; border: 0; background: transparent;
    font: inherit; font-size: max(16px, 1rem); font-variant-numeric: tabular-nums; text-align: center;
  }
  [data-slot="number-input-group"] input:focus-visible { outline: none; } /* the box takes the ring */
  @media (hover: hover) and (pointer: fine) { [data-slot="number-input-group"] button:hover:not(:disabled) { background: var(--accent); color: var(--foreground); } }
  ```

- **Never block paste**, least of all in password and code fields.
- **Wrap fields in a real `<form>`** so Enter submits and password managers work.
- **Let text areas grow** with what people write, rather than scroll inside a small box: they see their whole message, and the form reads top to bottom. UI SDK: `<Textarea auto-resize />`, which uses the native property where it exists and measures elsewhere. Natively, bound it, or an empty field collapses to a sliver and a long one pushes the submit button off screen:

  ```css
  textarea {
    field-sizing: content;
    width: 100%; /* field-sizing sizes the width too: empty, it shrinks to 19px */
    min-height: calc(3lh + 16px); /* three lines, plus the vertical padding */
    max-height: calc(12lh + 16px); /* then it scrolls inside */
  }
  ```

  Where `field-sizing` is missing, it simply stays at its minimum height and scrolls, which is fine. A chat composer pinned to the bottom grows upwards the same way, with a lower maximum (about 6 lines) so the conversation stays visible.

### When to validate

| Moment | Do |
| --- | --- |
| While typing the first time | Nothing. Don't call `a@` invalid mid-word |
| On blur, if not empty | Show the error |
| While correcting an error | Re-check on every keystroke, so the error clears at once |
| On submit | Show all errors, focus the first invalid field, keep every value |

`Field` follows the last row by itself: its errors appear after a submit attempt, update as the value changes, and the first invalid control takes focus. Add the blur check only on long forms.

Keep the submit button enabled. A disabled button can't explain what is missing. While a submission is in flight, keep a pending flag and set `disabled` with `focusable-when-disabled` on the submit `Button`, so focus stays on it. UI SDK's `Button` tracks only the Promise from its own click handler, not the form's submit; for an action outside a form, return that Promise and it handles pending by itself ([states.md](states.md)).

---

## Keyboard Shortcuts

- Ignore single-key shortcuts while the user types in `input`, `textarea` or `contenteditable`.
- Ignore Enter while `event.isComposing` is true, or you will submit half-typed Japanese, Chinese and Korean text.
- Show ⌘ on Mac and Ctrl elsewhere.
- Teach shortcuts in tooltips and menu items, next to the action.
- Escape closes the topmost layer only, one at a time.
- Keys stop while a menu, a select or a dialog is open: the open part owns them.
- `/` goes to the search field, as on most sites. Show it in the empty field (`<kbd>` at its end, hidden once the field has focus or text) and set `aria-keyshortcuts="/"` on the input.
- `?` opens the list of shortcuts. Write the keys once, in one table that both runs them and writes the list, so the list can't drift from what the keys do.
- Show key hints only where there is a keyboard and a mouse: `@media (hover: hover) and (pointer: fine)`. On a phone they are noise.
- With UI SDK, `registerShortcut()` binds a key and `shortcuts.list()` writes the help. They aren't in every build (the ui-sdk.dev CDN's beta.25 lacks them): there, one `keydown` listener over your table, with `matchesShortcut(event, "mod+a")`, does the same. `formatShortcut("mod+a")` gives ⌘A or Ctrl+A for display. It wraps the keys in invisible characters that keep their order in right-to-left text, so compare key names, never the formatted text.

### Hold a modifier to reveal them

A list people jump between all day (chats, projects, inboxes) can number its first nine rows: hold ⌘ (Ctrl elsewhere) and each row shows its shortcut, ⌘1 to ⌘9 jump straight to it.

```js
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? "Meta" : "Control";
let timer;
const show = (on) => sidebar.toggleAttribute("data-shortcuts", on);

addEventListener("keydown", (e) => {
  if (e.key === MOD) { if (!e.repeat) timer = setTimeout(() => show(true), 300); } // ⌘C or ⌘V never flash the hints
  else clearTimeout(timer);
  const n = /^Digit([1-9])$/.exec(e.code); // the physical key: on AZERTY, e.key for "1" is "&"
  if (n && (isMac ? e.metaKey : e.ctrlKey) && !e.shiftKey && !e.altKey) {
    const link = sidebar.querySelectorAll("a[data-chat]")[n[1] - 1];
    if (link) { e.preventDefault(); link.click(); } // the router handles it like a click
  }
});
addEventListener("keyup", (e) => { if (e.key === MOD) { clearTimeout(timer); show(false); } });
addEventListener("blur", () => { clearTimeout(timer); show(false); }); // ⌘-Tab away: the keyup never arrives
```

```css
.chat { position: relative; overflow: hidden; white-space: nowrap; --row-bg: var(--sidebar-bg); }
.chat[aria-current="page"] { --row-bg: var(--accent); background: var(--row-bg); }
.chat .key { /* <kbd class="key" aria-hidden="true">⌘1</kbd> inside the link */
  position: absolute; inset-block: 0; inset-inline-end: 0;
  display: flex; align-items: center; padding-inline: 28px 8px;
  background: linear-gradient(to right, transparent, var(--row-bg) 24px); /* the title fades out beneath it */
  opacity: 0; filter: blur(4px);
  transition: opacity 150ms var(--ease-out), filter 150ms var(--ease-out);
}
[data-shortcuts] .chat .key { opacity: 1; filter: none; }
[dir="rtl"] .chat .key { background: linear-gradient(to left, transparent, var(--row-bg) 24px); }
@media (prefers-reduced-motion: reduce) { .chat .key { filter: none; } }
```

- The tag carries its own fade, so the title needs no change: it disappears under the gradient. `--row-bg` follows the row's state, so the fade matches on hover and on the current row too.
- Put `aria-keyshortcuts="Meta+1"` (`Control+1` off Mac) on each link and `aria-hidden` on the tag: screen readers hear the title once, plus the shortcut.
- The numbers follow the rows on screen. If the list reorders by recent activity, ⌘1 changes meaning; pinned items make steadier targets.
- In a browser tab, ⌘1–9 and Ctrl+1–9 already switch the browser's own tabs, and people rely on that. Offer this in a desktop app or an installed app window, where the page receives those keys.
- Holding a key is invisible until someone knows it. Mention it once in the shortcut list and in the tooltip of the first row.

**Test:** put the mouse away and complete the main flow with Tab, Enter, Space, arrows and Escape. You should always know where you are.

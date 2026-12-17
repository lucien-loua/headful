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
| One of a few values | `RadioGroup` or `SegmentedControl` when there is room to show them all, `Select` otherwise |
| Menu of actions, combobox, tabs, slider, switch | The UI SDK part of the same name, or the component library the project already has |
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
- **Never block paste**, least of all in password and code fields.
- **Wrap fields in a real `<form>`** so Enter submits and password managers work.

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

**Test:** put the mouse away and complete the main flow with Tab, Enter, Space, arrows and Escape. You should always know where you are.

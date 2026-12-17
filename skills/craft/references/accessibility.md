# Accessibility

What makes an interface work with a screen reader, a keyboard, large text or high contrast. It is also what makes it robust for everyone else. Focus rings, fields and shortcuts are in [forms-and-keyboard.md](forms-and-keyboard.md).

## Structure People Can Jump Through

Screen reader users move by headings and landmarks, the way others skim.

- One `<h1>`, then levels in order. Choose the level for the structure and the size with CSS.
- `<header>`, `<nav>`, `<main>`, `<footer>`. Two `<nav>`s need an `aria-label` each.
- The first focusable element is a "Skip to content" link, visible once focused.
- A list of things is a `<ul>`, so the count is announced. With `list-style: none`, add `role="list"`: Safari drops the meaning otherwise.
- The DOM order is the reading and Tab order. Never reorder with `order`, `row-reverse` or grid placement when the meaning changes.

## Names

Every control needs a name that says what it does, even out of context.

| Case | Name |
| --- | --- |
| Icon button | `aria-label="Delete invoice 1042"`, not "Delete" ten times |
| Button with text | The text. An `aria-label` must contain the visible words, or voice control fails |
| Link | Where it goes: "Read the pricing guide", not "Click here" |
| Decorative icon or image | `aria-hidden="true"` or `alt=""` |
| Meaningful image | What it tells, not what it is: "Sales doubled in March" |

## ARIA Is a Promise

A role tells people which keys will work. `role="menu"` without arrow keys is worse than a plain list of buttons. Use a native element first, then a tested component, and write ARIA by hand last.

State belongs in attributes, and CSS can read it from there, so the two never disagree:

```css
[aria-expanded="true"] > .chevron { rotate: 180deg; }
[aria-current="page"] { font-weight: 600; } /* reserve its width: typography.md, "Bold Without Pushing" */
[aria-selected="true"] { background: var(--accent-soft); }
```

## Saying What Changed

Changes away from the focus are silent unless they are announced.

- UI SDK parts announce their own changes: `CommandStatus` and `ComboboxStatus` give the count, `Button` says it is still pending, toasts are read out. For anything else, `announce("Link copied")` from `@ui-sdk/core`; `{ priority: "assertive" }` only for what can't wait.
- By hand: `role="status"` for results, saves and counts, `role="alert"` only for what can't wait. The element must be in the page, empty, before its text arrives.
- Announce the outcome once: "12 results". Don't announce every keystroke, and never put `aria-live` on the container of a results list: the whole list gets read aloud.
- After a client-side navigation, move focus to the new `<h1>` (`tabindex="-1"`) and update `document.title`.

## Zoom, Contrast and Pointers

- At 400% zoom, a 1280px window behaves like a 320px one. Everything must still fit in one column, with no sideways scrolling except for tables and maps.
- Avoid fixed heights on anything that contains text. Use `min-height`.
- Windows high contrast removes backgrounds and shadows. Give a control that is only a filled shape a `border: 1px solid transparent`, which becomes visible there. Test with `forced-colors: active`.
- Anything done by dragging needs another way: buttons, arrow keys, a menu ("Move up").
- Don't put a time limit on reading. A toast holding an action stays at least until it has been hovered, focused or dismissed.

## Hiding

| Goal | Use |
| --- | --- |
| Hide from everyone | `hidden` or `display: none` |
| Hide from the eye only | A `.visually-hidden` class |
| Hide from screen readers only | `aria-hidden="true"`, never on something focusable |
| Visible but unusable for now | `inert` |

```css
.visually-hidden:not(:focus, :active) {
  position: absolute; width: 1px; height: 1px;
  overflow: hidden; clip-path: inset(50%); white-space: nowrap;
}
```

## Check in Five Minutes

1. Tab through the page. Can you see where you are, reach everything and leave every layer?
2. Zoom to 200%, then 400%.
3. Turn on VoiceOver or NVDA and complete the main task without looking.
4. Run axe or Lighthouse. They catch about a third of the problems, so a clean score proves little.

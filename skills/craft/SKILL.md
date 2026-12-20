---
name: craft
description: "Design engineering for web interfaces in React, Vue, Svelte, Solid, Angular or plain HTML: builds on UI SDK components, then polishes and reviews UI until it feels finished. Covers loading, empty and error states, forms, keyboard and accessibility, dialogs, menus and toasts, tables, search and filters, navigation, interface text, layout, mobile, colour and dark mode, typography, icons, shadows, motion, gestures and perceived speed. Use whenever creating or changing a page, screen or component, styling or animating something, reviewing front-end code, or running a UI or UX audit, and whenever the user says a screen feels off, janky, slow, cheap, confusing or unfinished, even if they never say design. Writes motion natively, without an animation library."
license: MIT
---

# Craft

Build interfaces where small correct details add up. Users rarely notice one of them; they notice the sum, as a product that feels solid. Most of the work is therefore restraint and consistency, not decoration.

## Pick the mode

Take the target from the request or from the text after `/craft`. With no target, use the UI files changed most recently in this conversation or in the git diff; if there are none, ask.

| The user wants | Do | Edit files? |
| --- | --- | --- |
| Something new built | Follow the order below from step 1 | Yes |
| Something existing improved ("feels off", "polish this") | Find the causes first, then fix them in that component only | Yes |
| An opinion, review or audit | Report in the format under "Reviewing", at the end | No, unless asked |

## Work in this order

Each layer hides flaws in the next, and animating a screen with no error state is decoration.

1. **Read the project.** Find the framework, the component library and the styling system with their versions, then the design tokens and one or two well-made components. Project conventions win over the values in this skill: a consistent 8px radius beats a "better" 12px used once. Accessibility is the exception, but not a licence to restyle: when a token fails contrast or a target is too small, keep using the token, and report the failing pair with the value that would pass. Change a token only when asked.
2. **States and real content.** Loading, empty, error, long text, failed request.
3. **Semantics, focus and keyboard.** UI SDK parts for anything with behaviour, real links, buttons and headings for the rest.
4. **Spacing, hierarchy and type.**
5. **Surfaces and colour**, in both themes.
6. **Motion**, last.
7. **Look at it.** With a browser tool, check about 375px, 768px, 1024px and 1280px wide (nothing scrolls sideways at any of them), both themes, keyboard only. Without one, say what was not checked visually.

Stay in scope: when asked for one component, change that one, and mention problems seen elsewhere instead of fixing them. Don't add a dependency for a detail CSS can handle; UI SDK is for behaviour, not decoration.

## Build on UI SDK, in the project's framework

[UI SDK](https://ui-sdk.dev) is the foundation: anything with behaviour (button that waits, field, menu, dialog, select, combobox, search results, tabs, tooltip, toast, split view, date picker, drawer...) is a UI SDK part, and its helpers handle the rest of the behaviour: async search, toasts, announcements, saved preferences and the theme, selection ranges, focus that moves with the keys or recovers after a delete, shortcuts. Before writing behaviour by hand, check that UI SDK has none for it. It ships the same unstyled, accessible parts for React, Vue, Svelte, Solid, Angular and custom elements, so the framework named in the request decides the package and nothing else changes. What this skill adds is everything the parts leave open: states, words, layout, type, colour and motion.

Read [ui-sdk.md](references/ui-sdk.md) before writing the first part: packages, the notation in each framework, which part covers which need, motion recipes, traps. The examples in the references are written in Vue, except [controls.md](references/controls.md), [overflow.md](references/overflow.md), [layout-shift.md](references/layout-shift.md), [continuity.md](references/continuity.md), [scroll-scenes.md](references/scroll-scenes.md), [collectible-card.md](references/collectible-card.md) and parts of [states.md](references/states.md), [overlays.md](references/overlays.md) and [data.md](references/data.md), which use plain CSS and web components; the part names, the `data-slot` attributes and the CSS are the same in every framework.

Write the result the way this project does: its framework, its styling (Tailwind, CSS modules, scoped styles, plain CSS), its naming. Two exceptions to UI SDK: a project that already uses another component library keeps it, and a page that may not add a dependency (and doesn't have UI SDK already) uses native elements; each reference gives that fallback in a line.

## References

Before building or changing a part, read the file that covers it: they hold the tested code and the edge cases. In a review, read those that match what is on the screen.

| File | Read it for |
| --- | --- |
| **What the interface does** | |
| [states.md](references/states.md) | Which kind of wait (spinner, skeleton, progress, optimistic), empty, error, streaming content, offline, undo, real content |
| [forms-and-keyboard.md](references/forms-and-keyboard.md) | Fields, validation timing, native controls, clickable cards, focus, shortcuts |
| [controls.md](references/controls.md) | Switch, checkbox, radios, segmented control, select or menu: which one, when it takes effect, marks in lists, split buttons |
| [overlays.md](references/overlays.md) | Dialogs, menus, popovers, tooltips, sheets, toasts or notifications, which one to pick, and the sheet any popup becomes on a phone |
| [data.md](references/data.md) | Tables: columns that hold still, a header that stays, sorting, refreshing without blanking, editing cell by cell, density, resizing, narrow tables; search, filters, bulk selection, long lists, numbers, dates, charts |
| [navigation.md](references/navigation.md) | URL state, Back, page changes, wayfinding, command palette, first visit |
| [app-ui.md](references/app-ui.md) | Split views, sidebars, tabs, toolbars, collapsing panels, locked actions |
| [accessibility.md](references/accessibility.md) | Structure, names, ARIA, announcements, zoom, high contrast, a five-minute check |
| [writing.md](references/writing.md) | Labels, buttons, errors, empty states, consequences, text that can be translated |
| [ui-sdk.md](references/ui-sdk.md) | Choosing the package for the framework, who does what, motion recipes, traps |
| **How it looks** | |
| [layout-and-theme.md](references/layout-and-theme.md) | Spacing, hierarchy, mobile, safe areas, right-to-left, z-index, dark mode |
| [overflow.md](references/overflow.md) | Text and controls that run out of room: what gives way first, similar names, numbers kept at both ends, compact figures, fading tab strips, tooltips only when cut, breadcrumbs, toolbars |
| [scrollbars.md](references/scrollbars.md) | Thin bars that follow the system setting, capped thumbs, sticky bars for wide tables, search matches and landmarks on the track |
| [typography.md](references/typography.md) | Sizes, rhythm, font loading, links, line breaks, digits |
| [color.md](references/color.md) | Palettes, OKLCH, token names, contrast, gradients |
| [surfaces.md](references/surfaces.md) | Nested corners, depth, hairlines, a field's edge, optical centring, icons, pictures, target size |
| **How it moves and runs** | |
| [animations.md](references/animations.md) | Enter and exit, icon swaps, press feedback, moving between layouts |
| [advanced.md](references/advanced.md) | Springs, clipping, dragging, transforms, finding out why a motion looks wrong |
| [scroll-scenes.md](references/scroll-scenes.md) | Landing pages and portfolios: cards that stack or fly apart, a pinned gallery, cover flow, a picture that opens, all driven by the scroll position in CSS |
| [collectible-card.md](references/collectible-card.md) | A membership card, ticket or badge that tilts and catches the light: foil, glare, rim, thickness, turning over, six finishes |
| [continuity.md](references/continuity.md) | Shared elements from one screen to the next and back: card to page, player, chart, search, a tab pill that stretches, page to page |
| [layout-shift.md](references/layout-shift.md) | Nothing moves once it is there: finding and reporting layout shifts, media, labels that change, field messages, numbers, fonts, inserted UI |
| [performance.md](references/performance.md) | Loading, images, layout jumps, what to transition, `will-change`, heavy canvas |
| [modern-css.md](references/modern-css.md) | What CSS now does without JavaScript, and what needs a fallback |

## Deciding on motion

Answer in order. The first question removes most animations.

**1. How often will someone see it?**

| Frequency | Decision |
| --- | --- |
| 100+ times a day, or started from the keyboard (shortcut, command palette) | None. Speed is the polish |
| Many times a day (hover, moving through a list) | Colour or opacity only, very short |
| Occasional (menu, dialog, drawer, toast) | Standard, values below |
| Rare (onboarding, celebration, page entrance) | Room for delight |

When the same element opens by mouse and by keyboard, animate the pointer path and make the keyboard path instant.

**2. What does it explain?** Where something came from, what changed, that a press registered. If the answer is "it looks nice" and people see it often, leave it out.

**3. Which easing?** The built-in keywords are too weak, so use curves:

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);       /* entering, leaving, default */
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);   /* moving or morphing on screen */
--ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);    /* drawers and sheets */
```

Use `ease` for hover and colour, `linear` for constant motion. Avoid `ease-in`: it is slowest at the moment the user is watching for a response.

**4. How long?** Under 300ms, except large surfaces.

| Element | Duration |
| --- | --- |
| A press | 100–160ms |
| Tooltip, small popover | 125–200ms |
| Menu, select | 150–250ms; a fade alone for a list that opens over its field, 100ms |
| Dialog | 200–300ms |
| Drawer, full-height sheet | 250–500ms |

**Native only.** Write motion with CSS transitions, `@starting-style`, keyframes and `element.animate()`. It ships no JavaScript, can run off the main thread and covers everything here, so don't write or suggest Framer Motion (`motion`), GSAP, React Spring or similar. A framework's own transitions (Vue `<Transition>`, Svelte `transition:`, Angular `animate.enter`) are fine: they add no dependency.

If the project already uses a library, correct bad values in place (a `scale: 0`, a 600ms fade) or delete a pointless entrance, but don't replace the library unless asked. Write new motion natively.

## Defaults

Use these when the project has no convention of its own, and as the checklist before finishing.

**States and access**
- Loading, empty, error and long-content cases are handled; a failed request never loses the user's input.
- Real `<button>` and `<a>`; `aria-label` on icon-only buttons; visible labels on inputs, with `autocomplete` and 16px text on mobile.
- Visible `:focus-visible` ring, and the whole flow works from the keyboard.
- The URL holds what people would expect after a reload or on Back: tab, filters, search, open record.
- Hit areas at least 40×40px (44 on touch), extended with a pseudo-element, never overlapping.
- `prefers-reduced-motion`: drop movement, keep short fades.

**Words and colour**
- Buttons name their action ("Delete invoice"), errors say what to do next, and one thing keeps one name.
- Colours come from tokens named by job: the project's, or shadcn's extended when it has none. Text contrast 4.5:1, icons 3:1, a field's outline 3:1 when nothing else (a visible label, an icon) shows the field, and colour never carries meaning alone.

**Type**
- `text-wrap: balance` on headings, `pretty` on short body text.
- `tabular-nums` on numbers that change or line up in columns.
- `-webkit-font-smoothing: antialiased` once, at the root.

**Space**
- Space grows from the inside out: 8px between the parts of a group, 16 inside a container, 24 between blocks, 32–48 between sections. A container's padding is never smaller than the gap between its children.
- One content edge per page: the bar, the heading and every box start on the same line; a ghost button at an edge hangs out by its padding.

**Surfaces**
- Radius grows with the size of the box (for example 12px on buttons, 16px on cards and inputs, 24px on dialogs), from the project's tokens.
- Nested radii are concentric: `outer = inner + gap`, where the gap is the padding plus the border. The outer box keeps the project's radius and the inner one is computed. Never below 4px inside. From a 24px gap up, the corners no longer read as nested: choose each freely.
- Something in a corner (a card's button, a close button, a footer's action) sits as far from each edge it touches. Keep the row beside it one line tall and put the explanation under the card.
- Layered transparent shadows for elevation. Every line (an edge, a divider, a cell, a field's edge) is one pixel of the screen, `--hairline`: 1px, 0.5px at 2x, a third at 3x, drawn with `box-shadow`. Chromium rounds a thinner border, outline or height up to 1px.
- Optical over geometric centring: in a button with an icon, icon-side padding = text-side padding − 2px; nudge play triangles right.
- Images get `outline: 1px solid rgb(0 0 0 / 0.1)` with `outline-offset: -1px`, white at the same opacity in dark mode. Tinted greys look like dirt.

**Motion**
- Name the properties: `transition: transform 150ms`, never `all`.
- Transitions for anything the user can interrupt; keyframes only for sequences that run once.
- Press: `scale: 0.96` on buttons, about 0.98 on cards and wide rows, never below 0.95. None where it would distract, such as steppers and dense toolbars.
- Enter from `scale(0.95)` and `opacity: 0`, not from `scale(0)`. Icon swaps are the exception: `0.25 → 1` with opacity and a 4px blur, over 300ms.
- Exits are shorter and quieter than enters: about 150ms and a small fixed offset.
- Popovers grow from their trigger (`transform-origin`); dialogs from the centre.
- Stagger only rare, page-level entrances: split into title, text and actions, 30–100ms apart, or a grid's first reveal from the centre. Menus and lists people open all day appear as one piece.
- Never transition `height` to `auto` with a `max-height` hack: UI SDK's measured panel height, or a grid row from `0fr` to `1fr`.
- Once one tooltip is open, its neighbours open instantly.
- Holding to confirm fills slowly and empties fast: give people time to decide, never to wait.
- Nothing animates on page load unless it is a deliberate entrance.
- Movement on hover only where a real pointer exists: `@media (hover: hover) and (pointer: fine)`.
- `will-change` only on `transform`, `opacity` or `filter`, and only after seeing a first-frame stutter.

## Reviewing

On existing code, start with the bundled scanner, in this skill's own directory. It is read-only and needs only Python 3:

```bash
python3 <this-skill-directory>/scripts/audit.py src
```

Its `table-*` rules check data tables against [data.md](references/data.md): roles, `aria-sort`, numbers, actions on hover, row clicks, select-all, sticky headers, expanding rows, column widths and refetches. `FIX` items are almost always wrong. `REVIEW` items depend on context, so open the file before reporting one: `duration-500` is fine on a landing page. The script only matches text patterns. It can't see a swallowed error, a missing state or awkward hierarchy, so read the components too, whatever it finds.

Answer the user's own question first, in two or three sentences ("It feels cheap because…"). Then report with one Before/After table per principle, one row per change, and `file:line` in the Before cell:

```markdown
#### Errors the user never sees
| Before | After |
| --- | --- |
| `Form.tsx:42` `catch {}` | Show "Couldn't save. Try again." beside the button and keep the values |
```

Order the groups by what they cost the user: what blocks someone (no keyboard access, lost input, missing error) before what merely looks off. Leave out principles with nothing to change. End with the three changes to make first. Say what you could not check, and mark what depends on files you haven't seen, such as a global CSS reset.

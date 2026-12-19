# Building on UI SDK

[UI SDK](https://ui-sdk.dev) (`@ui-sdk/*`, by Vercel Labs) ships the behaviour of components without their look: keyboard, focus, dismissal, placement, ARIA, right to left. This skill is the other half: how the result looks, reads and moves. Use it for anything with real behaviour, and spend the time saved on the details.

**Contents**
- [When to use it](#when-to-use-it)
- [Package per framework](#package-per-framework)
- [Read its docs, not your memory](#read-its-docs-not-your-memory)
- [One notation, six frameworks](#one-notation-six-frameworks)
- [Who does what](#who-does-what)
- [Motion recipes](#motion-recipes)
- [Finish the look](#finish-the-look)
- [Traps](#traps)

## When to use it

| Situation | Do |
| --- | --- |
| `@ui-sdk/*` is in `package.json` | Use it for every component it ships, and its helpers (`useAsyncOptions`, `toast`, `announce`, `createPreference`) before writing the same logic by hand. "No new dependency" doesn't rule it out: it is already there |
| New project or page, or a project with no component library | Use it. Say in the reply that you added it |
| The project already has another library (Radix, shadcn/ui, Reka UI, Bits UI, Angular Material, ...) | Keep that one. Two libraries means two sets of keyboard and focus habits. Suggest UI SDK only if asked, or if theirs lacks the component |
| The request says no new dependency, or the framework is too old | Native elements, with the recipes in the other files |
| A link, a heading, plain text, a layout | Plain HTML. There is no behaviour to borrow |

## Package per framework

The framework is the one named in the request, or else the one in the project. Never switch it to suit the library.

| Framework | Package | Needs |
| --- | --- | --- |
| React, Next.js | `@ui-sdk/react` | React 19 |
| Vue, Nuxt | `@ui-sdk/vue` | Vue 3.5, Nuxt 4 |
| Svelte, SvelteKit | `@ui-sdk/svelte` | Svelte 5.33 |
| Solid | `@ui-sdk/solid` | Solid 2 |
| Angular | `@ui-sdk/angular` | Angular 21 |
| Astro, Rails, Laravel, plain HTML with a bundler | `@ui-sdk/web` | Custom elements such as `<ui-menu>` |
| One HTML file, no build | Two tags, below | A network connection |

Install the package with `@ui-sdk/core`, at the same version. Versions move fast while it is in beta, so check the peer dependencies of the current release rather than this table when an install complains. Pin the exact version (`npm i -E`): a beta's minor release can rename a part.

With a bundler, the page's own module imports each part it uses, `import "@ui-sdk/web/menu"`: the root entry registers nothing and nothing loads by itself, so a tag left out stays an unknown element. List the tags the page writes, its scripts included, and import one entry per part. Put `@import "@ui-sdk/core/layer.css";` first in the global stylesheet: it holds the few rules the parts need and sits in a layer under every other style.

```html
<script type="module" src="https://ui-sdk.dev/web.js"></script>
<link rel="stylesheet" href="https://ui-sdk.dev/web.css">
```

A file that must open offline can't use those: write it with native elements.

## Read its docs, not your memory

Part names and props change between versions, and guessing them is the main way to go wrong.

1. If a `ui-sdk` skill is listed among your skills, load it for structure, state and tests. It is optional: to add it, `npx skills add vercel-labs/ui --skill ui-sdk`.
2. Otherwise read `node_modules/@ui-sdk/<framework>/docs/llms.txt`, then `docs/components/<name>.md` for each component you use. With no build, read https://ui-sdk.dev/web.md.

## One notation, six frameworks

The examples in this skill are written in Vue. The parts have the same names everywhere and render the same `data-slot`, so the CSS is identical across frameworks:

| Framework | A menu trigger, written | Imports |
| --- | --- | --- |
| React, Solid, Svelte | `<MenuTrigger>`, events as `onAction` | `@ui-sdk/react/menu`, `@ui-sdk/solid/menu`, `@ui-sdk/svelte/menu` |
| Vue | `<MenuTrigger>`, events as `@action` | `@ui-sdk/vue/menu` |
| Angular | `<button uiMenuTrigger>`, attributes on your elements | `@ui-sdk/angular/menu` |
| Web components | `<ui-menu-trigger><button>…</button></ui-menu-trigger>` | `import "@ui-sdk/web/menu"` |

Helpers follow the same path: `useAsyncOptions` from `@ui-sdk/<framework>/async-options` (`createAsyncOptions` from `@ui-sdk/core/async-options` for web components), `toast` from `@ui-sdk/<framework>/toast`, and `announce`, `createPreference`, `createColorScheme` from `@ui-sdk/core`. Event and prop spellings differ a little per framework: check them in that framework's docs.

## Who does what

Where the other files explain how to write a behaviour by hand, UI SDK replaces the code, not the judgement around it. Before writing a keyboard handler, a selection model, a storage wrapper or a focus fix, look the need up in this table and in core's list of behaviours: the hand-written version is for what UI SDK lacks, with a comment that says so.

| Building | Part or helper | It handles | Still yours |
| --- | --- | --- | --- |
| Actions on a row or a button | `Menu` | Arrow keys, typing to find, focus return, diagonal pointer path | Order of items, names, wording, motion |
| A decision, a confirmation, a sheet | `Dialog`, `AlertDialog`, `Drawer` | Focus, Escape, inert page, scroll lock, swipe, pending confirm | Whether it should be a dialog at all, verb on the button, unsaved input (`dismissible`) |
| "Done", with Undo | `toast()`, `ToastRegion` | Queue, pause on hover, stacking, swipe | When not to show one, Undo, errors kept inline |
| A hint | `Tooltip` | Delay, neighbours opening at once | Keeping it to a few words |
| Views of one thing | `Tabs`, `TabsIndicator` | Arrow keys, measuring the selected tab, direction of travel | Counts, the moving pill, the URL |
| A form | `Field`, `Input`, `Select`, `Checkbox`, `Switch`, `RadioGroup`, `NumberInput`, `OtpInput` | Label, description and error wiring, errors after submit, focus on the first invalid | What the error says, autocomplete, the submit's pending state |
| Search with results | `Command`, `Combobox`, `Autocomplete` + `useAsyncOptions` | Debounce, stale requests, previous results kept, live count | Empty and error text, what a result opens |
| A split view, a sidebar | `Resizable`, `Collapsible` | Drag, keys, limits, collapse, saving the layout | Snap points, the handle's look |
| A button that waits | `Button` | Pending state, no double press, announcement | Width that doesn't jump, the wording |
| Selecting rows, paging | `CheckboxGroup` with a `parent`, `Pagination`; `createSelection` for ranges | Mixed state, links per page, the anchor a Shift range grows from | "Select all 1,240", which gestures to offer |
| Moving through rows, cells, chips with the keys | `createRovingFocus`, `createGridFocus`, `createTypeahead` | One Tab stop, arrows, Home and End, skipping disabled items | Which keys, what Enter opens |
| Focus when the focused item is deleted | `createFocusRecovery`, `keepFocus` | Waiting for the update, not stealing focus from a dialog, no scroll jump | Where focus should land |
| Keyboard shortcuts | `registerShortcut` (from beta.26), `matchesShortcut`, `formatShortcut` | One registry, `mod` per platform, the key's label | Which actions deserve a key, the `?` list |
| A remembered choice (density, layout); the theme | `createPreference`, `Preferences`; `createColorScheme` for light, dark and system; `preferencesScript` for a page with no server | `data-*` attribute, storage, other tabs, the system's scheme, no flash on load | Which choices are worth remembering |
| A component it doesn't ship (a table with keys, a stepper, a transfer list) | `definePrimitive` with behaviours from core's [All Behaviors](https://ui-sdk.dev/docs/core/behaviors) list (`docs/core.md` in the package) | State, parts, events, cleanup, the same notation in every framework | Its states, words and look |
| A message to screen readers | `announce()` | A live region that already exists | The words, and not announcing too much |

Loading, empty and error states, the URL, layout, type and colour are never covered by a component library. They are where most of the work in this skill goes.

## Motion recipes

Popups carry `data-starting-style` on their first frame and `data-ending-style` while they leave, and stay in the page until the exit has finished. No `@starting-style` and no script needed. `--transform-origin` already points at the trigger.

```css
[data-slot="menu-content"],
[data-slot="select-content"],
[data-slot="popover-content"] {
  transform-origin: var(--transform-origin);
  transition: opacity 180ms var(--ease-out), scale 180ms var(--ease-out);

  &[data-starting-style] { opacity: 0; scale: 0.95; }
  &[data-ending-style] { opacity: 0; scale: 0.98; transition-duration: 120ms; }
  &[data-modality="keyboard"] { transition: none; } /* instant from the keyboard: menu, select */
}

/* The next tooltip in a toolbar appears at once */
[data-slot="tooltip-content"] {
  transform-origin: var(--transform-origin);
  transition: opacity 125ms var(--ease-out), scale 125ms var(--ease-out);

  &:is([data-starting-style], [data-ending-style]) { opacity: 0; scale: 0.97; }
  &[data-instant] { transition: none; }
}

@media (prefers-reduced-motion: reduce) {
  [data-slot$="-content"]:is([data-starting-style], [data-ending-style]) { scale: 1; }
}
```

- **Dialogs** grow from the centre: same rule, `transform-origin: center`, 220ms in and 150ms out. The backdrop only fades.
- **Drawers** slide by themselves. Leave `translate` alone and set the curve and duration only.
- **The tabs pill** is `TabsIndicator`: move it with `--active-tab-left` and `--active-tab-width`, and hide it while `:not([data-visible])`.
- **Highlighted items** (`data-highlighted`) change at once. A fade there feels like lag when holding an arrow key.

## Finish the look

Either start from `@ui-sdk/core/web.css` and set its `--ui-*` tokens to the project's colours, radius and spacing, or write the styles yourself. Don't do half of each.

- Put `@import "@ui-sdk/core/layer.css";` first in the global stylesheet: it sets the layer order so the project's styles win, and holds what server-rendered pages need before they hydrate. Where a build can't import CSS from a package, `@layer ui-sdk;` as the first line sets the order. With no global stylesheet, add the import where the app's entry loads its CSS.
- **Vue scoped styles** don't reach elements a part renders internally (the toast list), and a popup may be moved to `<body>` where the top layer is missing, out of reach of `.wrapper :deep(...)`. Put a class on the part itself (`<MenuContent class="row-menu">` gets the scope attribute) or style popups from a global stylesheet. Svelte has the same issue, with `:global()`.
- Without `web.css`, every box is yours. Menu, Select, Combobox and Date Picker content keep the browser's popover border, padding and background: replace all three. Dialog content has those removed and isn't placed: centre it yourself (`position: fixed; inset: 0; margin: auto; height: fit-content`), and cap it to the window so a long one scrolls inside ([overlays.md](overlays.md#dialogs)).
- Style states through attributes (`data-open`, `data-highlighted`, `data-pressed`, `data-disabled`), never through a second class kept in sync by script.
- Read the `data-slot` in the rendered page before writing a selector; a few don't follow the usual name.
- Cap long popups with `max-height: min(var(--available-height), 420px)`.
- A select's list is at least as wide as its field: `[data-slot="select-content"] { min-width: var(--anchor-width); }`. A minimum, so a longer option widens the list instead of being cut. A menu opened from an icon button keeps its own minimum width.
- Text 4.5:1 on every fill. A highlighted row one shade away from white is the usual failure: make the fill clearly visible, and add an outline on `[data-modality="keyboard"] [data-highlighted]` so keyboard users never rely on a faint tint.

## Before the parts upgrade

With custom elements (`@ui-sdk/web` or the two tags), the page paints before the parts work. `web.js` finds the tags, then loads each part's module, then that module's own chunks, one round trip after another: about five, so seconds on a slow network. Until then a part is an unknown element. Nothing is open or closed, and no `data-slot` exists, so styles keyed on it (`web.css` included) don't apply yet. Reload with the network throttled, and the page shows every menu open and every field unstyled, then snaps into shape. The framework packages don't have this gap: their parts write `data-slot` and their state into the server's HTML.

- **Write the closed state in the HTML.** Menu, select, popover, tooltip and dialog content carry `hidden`, and the part keeps it in step once it runs. The CDN serves no `layer.css`, so keep that content hidden yourself where a rule gives it a `display`:

  ```html
  <ui-menu-content align="end" hidden>…</ui-menu-content>
  ```

  ```css
  :is(ui-menu-content, ui-select-content, ui-popover-content, ui-tooltip-content,
      ui-dialog-content, ui-alert-dialog-content)[hidden] { display: none !important; }
  ```

- **Style by tag whatever shows before.** The tag is there from the first paint. A part's `data-slot` sits on the tag of the same name (`ui-checkbox` gets `checkbox`), except a field's, which sits on the native `input` or `textarea`. An unknown tag is inline, so give it its `display`. `:is()` keeps the attribute's specificity, so nothing else changes:

  ```css
  :is([data-slot="checkbox"], ui-checkbox) { display: inline-grid; place-items: center; box-sizing: border-box; width: 18px; height: 18px; border: 1px solid var(--input); border-radius: 5px; }
  :is([data-slot="input"], ui-input > input) { box-sizing: border-box; height: 40px; padding-inline: 12px; border: 1px solid var(--input); border-radius: 10px; }
  ```

- **Write the starting state the CSS reads.** A switch on by default looks off until it upgrades unless the HTML says so too: `<ui-switch default-checked data-checked>`. The part removes `data-checked` if it doesn't match.
- **No text inside `ui-select-value`.** The part treats that text as yours and never replaces it, so the trigger keeps the first label whatever is chosen. Show it before upgrade from an attribute:

  ```html
  <ui-select-value data-before="All statuses"></ui-select-value>
  ```

  ```css
  ui-select-value:not([data-slot])::before { content: attr(data-before); }
  ```

- **Put the first skeleton in the HTML** and time it in CSS, so it needs no script ([states.md](states.md#skeletons)). Start the data request before awaiting `customElements.whenDefined()`: the request and the upgrade then overlap.
- **Preload the first screen's parts.** One `modulepreload` per part above the fold starts its module with `web.js` instead of after it: one round trip less. Use the version `web.js` resolves to: the short URLs redirect, and a preload of another URL loads the module twice.

  ```html
  <script type="module" src="https://ui-sdk.dev/web@0.1.0-beta.25.js"></script>
  <link rel="modulepreload" href="https://ui-sdk.dev/web@0.1.0-beta.25/menu.js">
  <link rel="modulepreload" href="https://ui-sdk.dev/web@0.1.0-beta.25/select.js">
  ```

To check, delay the CDN (DevTools throttling, or a Playwright route that holds `ui-sdk.dev` requests for a second) and take a screenshot before the upgrade. It should already look like the finished page while its data loads, with nothing open and no control unstyled.

## Traps

- **Hand-written roles beside the library.** `role="menu"`, `"dialog"` or `"listbox"` on a `<div>` means a component was missed.
- **The trigger of an open menu looks idle.** It gets `data-open`: style it like its hover state, so people see which row the menu belongs to.
- **`web.css` draws icons.** Chevrons and ticks come from pseudo-elements. Put your own `<svg>` in the part, or you get two.
- **Destructive actions** get `data-agent-confirm="Deletes invoice 1042"`, so that an AI agent driving the page has to ask a person first. Put it on the control that does the harm: the confirm button when a dialog asks first, the menu item when it acts at once.
- **Focus rings on highlighted items** come from `[data-modality="keyboard"] [data-highlighted]`, not `:focus-visible`: focus stays on the list or the field. `outline: none` on the item is then correct.
- **Events don't bubble.** `action`, `valuechange` and `openchange` fire on their own element only. One listener for every row's menu goes on the list, in the capture phase, which still passes through it: `rows.addEventListener("action", onAction, { capture: true })`. Where `action` fires depends on the part: a menu sends it from its root, with the item's value; a dialog or alert dialog sends it from the Close part that carries `action`, so a listener on the dialog itself never runs and the dialog closes without doing the work.
- **A value set from script fires nothing.** `group.value = []`, `select.value = "due:asc"` and `dialog.open = false` update the part and send no `valuechange` or `openchange`. Whatever depends on the value (a selected count, the URL, a history entry) goes stale: send the person's changes and your own through one function that updates all of it.
- **`data-slot` arrives after insertion.** Rows written with `innerHTML` get their `data-slot` in the next microtask, and only once the part's module has loaded. To focus a control in a row you just rendered, select it by structure: `ui-menu-trigger button`.
- **Focus after a dialog.** It goes back, once the dialog has closed, to what had focus when it opened. Safari doesn't focus a button that is clicked, so that can be the page itself: set `finalFocus` on the content to the control that opened it. When that control is about to go (a deleted row), wait for `openchangecomplete`, then move focus to a neighbour.
- **A page opened from a file can't load its own modules.** From `file://`, `<script type="module" src="shared.js">` and `import "./shared.js"` are refused; modules from the CDN and inline modules still load. A static page meant to open with a double-click keeps its own shared code in classic scripts with `defer`, which `import()` UI SDK and put what pages need on `window`. Open it from a file once before calling it done.
- **A radio group is a grid.** Used as the rows of a grouped list, give it `display: block`. In WebKit a grid row sized while the page loads, for example with the tab opened from the address, can keep that height afterwards and leave empty space under the last row.
- **Something looks broken inside the library.** Work around it, say so, and report it upstream only if the user agrees.

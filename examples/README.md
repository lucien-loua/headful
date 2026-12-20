# Examples

Seven interfaces built with the [craft](../skills/craft/SKILL.md) skill on [UI SDK](https://ui-sdk.dev), in plain HTML, CSS and JavaScript. They show what the skill asks for, in pages you can use: the states, the keyboard, both themes, the phone, and motion that explains something.

| Page | What to try |
| --- | --- |
| [Invoices](src/invoices/) | Narrow the window: the table drops columns, then turns into rows of two lines. Select rows with the keyboard (`j`, `k`, `x`, `Shift`+click), filter and sort, reload: the filters stay in the address. `?` lists the shortcuts. |
| [Settings](src/settings/) | Pick "Saving fails" in the states panel, change a field and save: the error appears and what you typed stays. Switches save at once and roll back if the save fails. Delete the account, then take it back from the banner. |
| [Stories](src/stories/) | Open a story: the picture and the title travel into the article. Press Back halfway through the opening: the page goes back to the list, not to the story. |
| [Event](src/event/) | Choose a ticket and a quantity, reserve, and get a ticket that stays after a reload. Try "Almost gone", "Sold out" (with its waitlist) and "Reserving fails" in the states panel. |
| [Reminders](src/reminders/) | Tick a reminder, then untick it before it leaves. Swipe a row on a phone, or press the left arrow on its check, to delete it, then Undo. |
| [Wallet](src/wallet/) | Press a card: it rises to the top and the others drop to the bottom of the window. Press one of those to switch to it; press the card on top, or Done, to put the stack back. Freeze it, then pick "Requests fail" and watch the switch come back. |
| [Music](src/music/) | Play an album and go back to the library: the mini player stays. Open it, drag the bar, then drag the sheet away. No sound: the interface is on show. |

Reminders, Wallet and Music follow the look of iOS: [apple.css](src/shared/apple.css) restates the colours and the springs on top of the shared tokens.

Each page has a **states panel** at the bottom left. It reloads the page as a slow network, a failed request, an empty list or a sold-out event, so you can see each state without breaking anything.

## Run them

With [bun](https://bun.sh):

```bash
cd examples
bun install
bun run dev       # http://localhost:5173, with hot reload
bun run build     # into dist/, with relative paths: serve it from any folder
bun run preview   # serves dist/
```

## Test them

Each page has a browser suite in `tests/`, run in Chromium and WebKit with [Playwright](https://playwright.dev). The suites check what people see and do: what shows on screen, where focus goes, what a failed request leaves behind, the distances that make a corner look right.

```bash
bunx playwright install chromium webkit   # once
bun run test                              # build, then every suite
node tests/run.mjs event stepper          # only some suites, after a build
node tests/run.mjs skill                  # only the skill's snippet tests
CLASSIC=1 bun run test                    # also with classic scrollbars, in an off-screen Chromium window
```

The runner serves `dist/` on port 8771 (or uses a server already there) and fails a suite that prints a `FAIL` line. Screenshots go to `tests/shots/`, which git ignores.

The skill's own snippets are tested too, in `tests/skill/`. Each test reads its snippets from the skill's markdown, as written, builds a page around them and checks that they do what the prose around them says. When a snippet or a heading changes, the test runs the new text, or fails if the heading is gone. They need no build: Playwright serves their pages itself, with UI SDK from `node_modules`.

## How they are made

```
src/
  index.html            the gallery
  shared/
    shared.css          tokens, the top bar, buttons, fields, groups: one file for every page
    apple.css           the iOS colours, large titles and springs of the last three pages
    preferences.js      theme and density, saved by UI SDK
    states.js           the states panel
    carry.js            moves an element from one page state to the next (view transitions)
    touch.js            turns on the pressed state in iOS Safari, the moment a finger lands
  invoices/  settings/  stories/  event/  reminders/  wallet/  music/
    index.html  <page>.css  <page>.js
tests/
  run.mjs               runs every suite, or the ones named
  <page>.mjs            one browser suite per page or rule
  skill/                the skill's snippets, read from its markdown and tested as written
public/
  theme.js              runs before the page paints, so a dark theme never flashes light
  pictures/             illustrations, drawn as SVG
  previews/             the gallery's screenshots, in both themes
```

- **UI SDK for behaviour.** Every menu, dialog, select, tab, toast, number input and scroll area is a UI SDK part, imported one by one (`import "@ui-sdk/web/menu"`). The CSS styles the parts through their `data-slot` and state attributes; the pages write no focus or keyboard logic of their own.
- **shadcn's token names.** Colours are `--background`, `--card`, `--primary`, `--muted-foreground` and the rest, so a shadcn theme pasted into `shared.css` restyles every page (on Reminders, Wallet and Music, `apple.css` comes after it and keeps its own colours). Tokens shadcn leaves out are named the same way (`--destructive-foreground`, `--destructive-soft`).
- **Spacing from a scale.** Every space is a named step (`--gap-group`, `--gap-attached`, `--pad-box`, `--gap-block`, `--gap-section`). Corners nest: an inner corner is the outer one minus the inset.
- **One container.** The top bar and every page share one width (`--page-max`), so the bar never moves from one page to the next.
- **The phone is iOS.** The bar is a material the page scrolls under; its line appears once something is under it, and the page's title moves into it as the large title goes under (scroll-driven, no script). Under a finger, targets are 44px, menus have 44px rows, the switch is the system's size, and a dialog is a sheet with a grabber that a swipe closes.
- **Lines are hairlines.** Every edge, divider, cell and field outline is `--hairline` thick: one pixel of the screen at any density. A field's outline is a ring in the same `--edge` colour as a card's, on a light fill; under `prefers-contrast: more` it goes to 1px in `--input`'s 3:1.
- **No framework.** Vite builds the pages, with no server rendering. UI SDK's packages are pinned to an exact version, because it is still in beta.

The gallery's previews are screenshots of each page at 1280×800 in each theme, cropped to the page's container and saved as WebP. A phone gets `<page>-phone-<theme>.webp` instead: the page at 390px wide in WebKit, with touch and a 2x screen, the 390×292 just under the top bar. Invoices is taken with the window ending where the preview does, so the table's foot sticks to its bottom edge, and on the phone scrolled to the table. Music is taken the same way, with a track playing so the mini player shows. Take them again when a page changes.

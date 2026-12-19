# Examples

Four interfaces built with the [craft](../skills/craft/SKILL.md) skill on [UI SDK](https://ui-sdk.dev), in plain HTML, CSS and JavaScript. They show what the skill asks for, in pages you can use: the states, the keyboard, both themes, the phone, and motion that explains something.

| Page | What to try |
| --- | --- |
| [Invoices](src/invoices/) | Narrow the window: the table drops columns, then turns into rows of two lines. Select rows with the keyboard (`j`, `k`, `x`, `Shift`+click), filter and sort, reload: the filters stay in the address. `?` lists the shortcuts. |
| [Settings](src/settings/) | Pick "Saving fails" in the states panel, change a field and save: the error appears and what you typed stays. Switches save at once and roll back if the save fails. Delete the account, then take it back from the banner. |
| [Stories](src/stories/) | Open a story: the picture and the title travel into the article. Press Back halfway through the opening: the page goes back to the list, not to the story. |
| [Event](src/event/) | Choose a ticket and a quantity, reserve, and get a ticket that stays after a reload. Try "Almost gone", "Sold out" (with its waitlist) and "Reserving fails" in the states panel. |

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

## How they are made

```
src/
  index.html            the gallery
  shared/
    shared.css          tokens, the top bar, buttons, fields, groups: one file for every page
    preferences.js      theme and density, saved by UI SDK
    states.js           the states panel
    carry.js            moves an element from one page state to the next (view transitions)
  invoices/  settings/  stories/  event/
    index.html  <page>.css  <page>.js
public/
  theme.js              runs before the page paints, so a dark theme never flashes light
  pictures/             illustrations, drawn as SVG
  previews/             the gallery's screenshots, in both themes
```

- **UI SDK for behaviour.** Every menu, dialog, select, tab, toast, number input and scroll area is a UI SDK part, imported one by one (`import "@ui-sdk/web/menu"`). The CSS styles the parts through their `data-slot` and state attributes; the pages write no focus or keyboard logic of their own.
- **shadcn's token names.** Colours are `--background`, `--card`, `--primary`, `--muted-foreground` and the rest, so a shadcn theme pasted into `shared.css` restyles every page. Tokens shadcn leaves out are named the same way (`--destructive-foreground`, `--destructive-soft`).
- **Spacing from a scale.** Every space is a named step (`--gap-group`, `--gap-attached`, `--pad-box`, `--gap-block`, `--gap-section`). Corners nest: an inner corner is the outer one minus the inset.
- **One container.** The top bar and every page share one width (`--page-max`), so the bar never moves from one page to the next.
- **No framework.** Vite builds the pages, with no server rendering. UI SDK's packages are pinned to an exact version, because it is still in beta.

The gallery's previews are screenshots of each page at 1280×800 in each theme, cropped to the page's container and saved as WebP. Take them again when a page changes.

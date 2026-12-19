# Navigation, URLs and Page Changes

People should always know where they are, be able to go back, and find things as they left them.

## The URL Is State

If someone reloads, shares the link or presses Back, they expect the same screen. Put the tab, filters, sort, page, search and open record in the URL. Leave out half-typed text, hover and open menus.

```js
function setParam(key, value, { push = false } = {}) {
  const url = new URL(location.href);
  value ? url.searchParams.set(key, value) : url.searchParams.delete(key);
  history[push ? "pushState" : "replaceState"](history.state, "", url);
}
```

Use the project's router when there is one. When you can't see whether there is one (a single component handed over on its own), say that the state belongs in the URL instead of writing to `history` behind a router's back. Push what feels like a new place (a record, a tab); replace what refines the same place (a filter, each letter of a search), or Back becomes a chore.

UI SDK parts are controlled the same way: read the parameter, check it against the allowed values, pass it as `value`, and write it back from the change event. Tabs: `:value="tab"` and `@value-change` calling `setParam("tab", value)`; listen to `popstate` when there is no router. `Pagination` takes `get-href`, so each page is a real link that opens in a new tab.

## Back Works

- Back closes a full-screen sheet or a photo viewer on a phone, because that is what people press.
- Restore the scroll position and the filters when returning from a record to its list.
- Never trap people with a redirect that sends them forward again.
- Warn before leaving only if work would really be lost. Saving a draft is better than asking.

## Showing Where You Are

- Mark the current item with `aria-current="page"` and more than colour: weight, or a filled background.
- The page title matches the link that led to it. `document.title` puts the specific part first: "Invoice 1042 · Acme".
- Breadcrumbs when there are three levels or more. The last one is the page itself, not a link. When they don't fit, keep the first level and the last two and put the middle in a menu ([overflow.md](overflow.md#other-overflows)).
- Keep the same order everywhere. Sorting navigation by recent use destroys muscle memory.
- About five destinations in a bottom bar on a phone, each with a word under its icon.
- If an icon-only sidebar is offered, let people choose it and remember the choice. UI SDK's `createPreference` with `createLocalStorage` (from `@ui-sdk/core`) and the `Preferences` part keep it on a `data-*` attribute (`data-sidebar="icons"`) that styles follow; a collapsible `ResizablePanel` with `auto-save-id` does the same for a dragged width.
- A site's main links grouped into panels: `NavigationMenu`, not `Menu`, which is for actions.

## Links Are Links

A link goes somewhere and a button does something. Using `<a href>` gives a new tab, a preview of the address and prefetching at no cost. Open a new tab only when leaving would lose work, and say so.

## Moving Between Pages

Navigate at once and fill in the content (from a list to a detail, [carry the picture and the title](continuity.md)). Waiting on the old page with no sign of life is the worst option: if the new page takes more than about 300ms, show its frame or a thin progress bar.

When an item grows into its page, a view transition keeps the link between them. It is an extra, so without support the change is simply instant:

```js
function go(update) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || still) return update();
  document.startViewTransition(update);
}
```

```css
::view-transition-group(*) { animation-duration: 220ms; }
.photo.opening { view-transition-name: photo; } /* one element at a time may hold the name */
```

For a site with ordinary page loads, `@view-transition { navigation: auto; }` on both pages is enough.

## Anchors and Scrolling

```css
:target { scroll-margin-top: 5rem; } /* not hidden under the sticky header */
@media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth; } }
```

Never take over the scroll wheel. A sticky header that hides going down should return on the first move up.

## Command Palette

Useful once there are more places than the menu can show. Open with ⌘K or Ctrl K, with no animation; recent items first, forgiving matching, the shortcut shown beside each action. It speeds up those who know it, so everything in it is also reachable elsewhere. Build it on UI SDK's `Command` inside a `Dialog`.

**The highlight moves, not the list.** `scrollIntoView()` defaults to `block: "start"`, so every arrow press pins the row to the top and slides the list under it, and the eye has nothing to follow. UI SDK's `Command`, `Menu`, `Select` and `Combobox` already scroll the minimum, so this only bites in a hand-built list or your own code that scrolls the highlighted row:

```js
row.scrollIntoView({ block: "nearest" }); // scrolls only when the row reaches an edge
```

## First Visit

Let people do something real within a minute. Sample content or a useful first action teaches more than a tour, and people close tours. Explain a feature where it is, the first time it matters, and never twice.

# Data: Tables, Search and Filters

Screens people use to find one thing among many, then act on it.

## Tables

- Text aligns to the start, numbers to the end with `tabular-nums`, and each header aligns with its column.
- The first column identifies the row: a name people know, not an internal id.
- Dividers or zebra stripes, not both, and rarely vertical lines. Spacing already makes the columns.
- Sticky header past one screen. Sticky first column when it scrolls sideways.
- Put units in the header ("Weight, kg") and the same number of decimals all the way down.
- An empty cell is "–" with a reason if there is one. Zero is a value; missing is not.
- Keep one row height. When text is long, truncate it and show it in full in the detail view.

```css
.table-wrap { overflow-x: auto; }
thead th { position: sticky; top: 0; background: var(--surface); box-shadow: inset 0 -1px var(--border); }
```

A border on a sticky header stays behind when it scrolls if the table uses `border-collapse: collapse`; the inset shadow doesn't.

**Sorting.** A `<button>` in the header, `aria-sort` on the `<th>`, and the arrow visible on the active column only. First click: A to Z for names, newest or largest first for dates and amounts.

**On a phone.** Drop columns by importance, or turn each row into two lines: name and amount, then the details. Squeezing seven columns helps nobody.

## Rows as Links

Put one real link in the row, on the name, and stretch it over the rest. Ctrl-click, middle click and "copy link" then all work:

```css
.row { position: relative; }
.row a.main::after { content: ""; position: absolute; inset: 0; }
.row button { position: relative; z-index: 1; } /* other actions stay clickable */
```

With a real `<tr>`, check Safari: older versions ignore `position: relative` on rows.

## Selecting Many

- UI SDK's `CheckboxGroup` with a `parent` checkbox in the header (see "Table" in its checkbox docs): checked, unchecked or mixed, wired with `aria-controls`. Pass `all-values` so the header is right on the first render. Add Shift-click for a range yourself.
- When something is selected, show the count and the actions where the toolbar was, so nothing moves.
- "Select all 1,240 results" is separate from "all 25 on this page". Confusing the two is how people delete too much.
- The result says how many worked: "23 archived, 2 failed", with a way to see the two.

## Search

The parts come from UI SDK ([ui-sdk.md](ui-sdk.md)): `Command` for a field over a list of results that stays open, `Combobox` when picking a value that closes the list, `Autocomplete` for suggestions under free text. Each takes `useAsyncOptions` (`createAsyncOptions` from `@ui-sdk/core/async-options` for web components), which waits for typing to pause, cancels the replaced request and keeps the previous results on screen while the next ones load. That is the whole of the race between "ca" and "cat". Don't rewrite it with a watcher and a timer.

```vue
<script setup lang="ts">
import { useAsyncOptions } from "@ui-sdk/vue/async-options"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList, CommandStatus } from "@ui-sdk/vue/command"

const orders = useAsyncOptions<Order>(async (query, { signal }) => {
  const res = await fetch(`/api/orders?q=${encodeURIComponent(query)}`, { signal })
  if (!res.ok) throw new Error(`HTTP ${res.status}`) // a 500 is a failure, not an empty list
  return res.json()
}, { debounce: 200, immediate: true })
const { state } = orders
</script>

<template>
  <label for="order-search">Search orders</label>
  <Command :filter="false" :status="state.status" @query-change="orders.setQuery" @action="open">
    <CommandInput id="order-search" placeholder="Number or customer" />
    <CommandStatus class="visually-hidden" v-slot="{ state: s }">
      {{ s.status === "error" ? "Couldn't load orders" : s.loading ? "Searching" : `${s.count} orders` }}
    </CommandStatus>
    <CommandEmpty v-slot="{ state: s }">
      <template v-if="s.empty && !s.loading && state.status !== 'error'">
        <template v-if="s.query">No order matches “{{ s.query }}”. <button @click="clear">Clear search</button></template>
        <template v-else>No orders yet. <a href="/orders/new">Create the first one</a></template>
      </template>
    </CommandEmpty>
    <p v-if="state.status === 'error'">Couldn't load orders. <button @click="orders.reload()">Try again</button></p>
    <CommandList>
      <CommandItem v-for="o in state.items" :key="o.id" :value="o.id" :label="o.number">…</CommandItem>
    </CommandList>
  </Command>
</template>
```

The same parts exist in every framework package, with the same names (`<ui-command-input>` for web components). With no dependency allowed, abort the previous `fetch` with an `AbortController`, ignore the answer when its signal was aborted, and treat `!res.ok` as an error.

- `:filter="false"` leaves matching and order to the server. For local data, leave the filter on and skip the loader: it filters with no delay.
- `CommandStatus` is the live region: it announces the count, and the list gets `aria-busy` while loading. `status` is already `"loading"` during the debounce, so a visible "Searching" would flicker on every pause in typing: keep the status for screen readers, and dim the old rows only past 300ms:

```css
[data-slot="command-list"] { transition: opacity 150ms var(--ease-out); }
[data-slot="command"][data-loading] [data-slot="command-list"] { opacity: 0.6; transition-delay: 300ms; }
```

- `clear` sets the query back through a `createCommandController()` passed as `controller`, then focuses the field. The visible `<label>` wires up through the input's `id`; `aria-label` alone is for fields whose purpose is obvious from an icon and a placeholder in a toolbar.
- An error keeps the previous items (`state.error`, `status === "error"`); `reload()` retries the same query.
- No result: repeat the query and offer a way out ("Clear search", "Search all projects"). That text is not the empty state for "no orders yet".
- Forgive accents, case, extra spaces and small typos, on the server or in a `filter` function.
- Results that open a page: run it from `@action` (Enter or a click). Keep a real link in the item when people will want to open it in a new tab.

## Filters

- Show the active ones as removable chips, with "Clear all". A hidden filter is a bug report waiting to happen.
- Show how many results each option would give, and don't let people choose a dead end without warning.
- Apply at once when it is fast. Use an Apply button when it is slow, or on a phone where the panel covers the results.
- Keep them in the URL ([navigation.md](navigation.md)).

## Long Lists

| Pattern | Good for |
| --- | --- |
| Pages (UI SDK `Pagination`, with `get-href` so each page is a link) | Looking for something, coming back to it, sharing the position |
| "Load more" | Browsing, with a footer still reachable |
| Endless scrolling | Feeds only. Restore the position on Back |

`useAsyncOptions` loads pages too: the loader gets `page` and returns `{ items, hasMore }`, and `@load-more` on Command or Combobox asks for the next one. Past a few hundred rows, render only the visible ones. Set `aria-rowcount`, and remember that the browser's own find no longer sees the rest, so offer a search.

## Numbers, Dates and Charts

- `Intl.NumberFormat` and `Intl.DateTimeFormat`, with the user's locale. 03/04 is two different days.
- "5 minutes ago" for recent events, with the exact time on hover and in `<time datetime>`. Switch to a date after about a week.
- Round for reading (1.2M), and keep the exact value one step away.
- A number needs a comparison: "up 12% on last month". Colour it by good or bad, not by up or down.
- Charts: bars for comparing, lines for time, and bars always start at zero. Label the lines directly rather than in a legend, and offer the data as a table.

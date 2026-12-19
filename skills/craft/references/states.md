# States and Real Content

Most UI looks right with three tidy items and a fast network. It feels unfinished everywhere else. Design the states below before polishing the happy path.

## The State Inventory

For any component that shows data or triggers work, decide what each state looks like:

| State | Question to answer |
| --- | --- |
| Loading (first time) | What holds the space so nothing jumps? |
| Refreshing | Can the old data stay visible? (Almost always yes) |
| Empty, never used | What is this for, and what is the first action? |
| Empty, filtered | Which filter caused it, and how do I clear it? |
| Error | What happened, is my work safe, what do I do now? |
| Partial | What if one of four widgets fails? (Never blank the page) |
| Overflowing | 1 item, 1,000 items, a 60-character name |
| Disabled / no permission | Why, and who can unlock it? |

The two empty states are different screens. "No projects yet, create one" is wrong when the user has 40 projects and a bad search term.

---

## Loading

Pick by the kind of wait, not by habit:

| The wait | Show | Key detail |
| --- | --- | --- |
| Over within 300ms | Nothing | A spinner that flashes feels slower than no spinner |
| One action, a few seconds | A spinner in the control that was pressed | Label and width stay ([below](#buttons-that-wait)) |
| A large area whose shape is known | [Skeleton](#skeletons) | Real line heights, so nothing moves when the content lands |
| A long job that can be measured | [Progress](#long-jobs) | How much is done; becomes the result in place |
| An action that nearly always succeeds and is easy to take back | The result, at once | [Optimistic](#optimistic-updates): put back, with a retry, if it fails |

**One indicator per wait.** A spinning button over a page of skeletons says twice that the same thing is happening. The control shows it when the action is the control's; the area shows it when its content is being replaced.

Wait 300ms before showing a loader, then keep it at least 500ms, so it never flickers:

```js
function delayedPending(show, { delay = 300, minVisible = 500 } = {}) {
  let timer, visible = false, shownAt = 0;
  return (pending) => {
    clearTimeout(timer);
    if (pending === visible) return;
    const wait = pending ? delay : Math.max(0, minVisible - (performance.now() - shownAt));
    timer = setTimeout(() => {
      visible = pending;
      if (pending) shownAt = performance.now();
      show(pending);
    }, wait);
  };
}

const setPending = delayedPending((on) => list.toggleAttribute("data-loading", on));
```

### Skeletons

For feeds, tables, cards and charts. A skeleton that doesn't match the final layout is worse than none: it promises one shape and delivers another. So don't draw boxes by hand: render the real row with made-up text and paint over the words. Line heights, gaps and columns are then the real ones.

```html
<ul class="people" aria-busy="true">
  <li class="person" aria-hidden="true"><span class="avatar skeleton"></span><span><b class="skeleton">Firstname Name</b><br><span class="skeleton">name@company.com</span></span></li>
  <!-- … as many rows as usually arrive -->
</ul>
```

```css
.skeleton { color: transparent; background: var(--muted); border-radius: 4px; user-select: none; }
```

- What doesn't depend on the data (title, tabs, filters, column headers) is there from the first frame, outside the skeleton.
- Vary the length of the made-up text a little, as real data would. A pulse is optional; drop it with reduced motion.
- Replace the whole area once. Rows that pop in one by one make the page jitter.
- The first load's skeleton ships in the page's HTML, so it doesn't wait for a script, and times itself in CSS:

  ```css
  [data-skeleton="first"] { animation: still-hidden 0s 300ms both; } /* hidden for 300ms, then shown */
  @keyframes still-hidden { from { visibility: hidden; } }
  ```

  It still stays 500ms once shown. Before replacing it, read when it appeared: `el.getAnimations()[0].startTime + 300`, on the same clock as `document.timeline.currentTime`. Later loads use `delayedPending` above.

### Buttons that wait

Return the Promise from the click handler of UI SDK's `Button`: it gets `data-pending`, keeps focus, ignores further presses, and tells screen readers after a second (`pending-announcement="Saving"`, in the page's language). If the Promise rejects, `state.error` holds the error for a retry label.

Swapping "Save" for a spinner resizes the button and moves its neighbours. Mark both contents with `data-show` and stack them in one grid cell:

```vue
<Button @click="save" pending-announcement="Saving">
  <span data-show="idle">Save</span>
  <span data-show="pending" data-slot="spinner" aria-hidden="true"></span>
</Button>
```

```css
:has(> [data-show]) { display: inline-grid; place-items: center; } /* the element that holds them */
[data-show] { grid-area: 1 / 1; }
[data-slot="button"]:not([data-pending]) [data-show="pending"],
[data-slot="button"][data-pending] [data-show="idle"] { visibility: hidden; }

/* Fast saves never show the spinner: the swap waits 300ms */
[data-slot="button"][data-pending] [data-show="idle"] { animation: still-shown 0s 300ms both; }
[data-slot="button"][data-pending] [data-show="pending"] { animation: still-hidden 0s 300ms both; }
@keyframes still-shown { from { visibility: visible; } }
@keyframes still-hidden { from { visibility: hidden; } }
```

`visibility` keeps both in the layout, so the width never changes. Keep the name inside the `animation` shorthand: a minifier such as Lightning CSS, which Vite uses, turns a nameless `animation: 0s 300ms both` into `animation: none`, and the spinner then shows at once in the built page while the dev server still waits. Check a delay like this one in the build, not only in development. With no dependency, the same CSS works on a native `<button>` with `aria-busy` in place of `data-pending`; block repeat submits in the handler.

**An icon that already says "again"** (Refresh, Sync) turns in place instead: it starts on the press, since the turn is the answer to the press, and always ends on a full turn. Stopped at a quarter, it looks broken.

```html
<button class="refresh" type="button"><svg data-turns aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 3v4h-4"/></svg>Refresh</button>
```

```js
const TURN = 700;

async function turnWhile(button, work) {
  if (button.ariaBusy === "true") return; // a second press while it runs does nothing
  button.ariaBusy = "true";
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const turn = button.querySelector("[data-turns]").animate(
    still ? { opacity: [1, 0.4, 1] } : { rotate: ["0deg", "360deg"] },
    { duration: TURN, iterations: Infinity }
  );
  try {
    return await work(); // the new data shows as soon as it is there, the icon finishes on its own
  } finally {
    const turns = Math.max(1, Math.ceil(turn.currentTime / TURN));
    turn.effect.updateTiming({ iterations: turns });
    turn.finished.then(() => { button.ariaBusy = "false"; });
  }
}
```

Say how it ended when the page doesn't show it: "Up to date" in a toast when nothing new came, or nothing at all when new rows did.

### Long jobs

Uploads, imports, exports: past about five seconds, people need to know how much is done, what comes next, and that they can go on working. A toast or a card in the corner leaves the page free; inside a form, put the same thing beside the field. One place, from start to end: it counts, then turns into the result.

```js
import { toast } from "@ui-sdk/web/toast";

function upload(file, url) {
  const request = new XMLHttpRequest(); // fetch doesn't report what has been sent
  const id = toast.loading(`Uploading ${file.name}`, {
    description: "0%",
    duration: Infinity,
    cancel: { label: "Cancel", onCancel: () => request.abort() },
  });
  const end = (options) => toast.update(id, { description: "", cancel: undefined, duration: 5000, ...options });
  const failed = () => end({
    type: "error",
    title: `Couldn't upload ${file.name}`,
    description: "Check your connection, then try again.",
    duration: Infinity, // it stays until someone answers it
    action: { label: "Try again", onAction: () => void upload(file, url) },
    cancel: { label: "Dismiss" },
  });

  let shown = 0;
  request.upload.addEventListener("progress", ({ loaded, total }) => {
    const percent = Math.floor((loaded / total) * 4) * 25; // by quarters: screen readers read every change out
    if (percent === shown || percent === 100) return;
    shown = percent;
    toast.update(id, { description: `${percent}%` });
  });
  request.upload.addEventListener("load", () => toast.update(id, { description: "Checking the file…" })); // sent isn't done
  request.addEventListener("load", () => (request.status < 300 ? end({ type: "success", title: `${file.name} uploaded` }) : failed()));
  request.addEventListener("error", failed);
  request.open("POST", url);
  request.send(file);
}
```

- For a finer count, use a card with UI SDK's `Progress`, which moves without being read out at each step.
- Never a bar that invents its progress. When nothing can be measured, name the step: "Reading the file", "Matching 1,240 contacts".
- A job of several minutes doesn't need the page: let people leave, and tell them when it ends ([overlays.md](overlays.md#toast-or-notification)).

---

## Content That Streams In

Chat answers, logs and generated text arrive in pieces, and the layout moves with them.

- Follow the end only while the reader is already there. If they scroll up, stop, and offer a "Jump to latest" button.
- Show something at once ("Thinking", the first step), because the first word can take seconds.
- Keep a Stop button where Send was, and keep the partial answer after stopping or failing.
- Render in batches, once per frame at most. Don't fade in each word: it makes reading slower.
- Announce the finished message to screen readers, not every fragment.

```js
const nearEnd = (el) => el.scrollHeight - el.scrollTop - el.clientHeight < 48;

function append(list, node) {
  const follow = nearEnd(list); // read before the content changes
  list.append(node);
  if (follow) list.scrollTop = list.scrollHeight;
}
```

## Offline and Stale

Say "Offline. Changes will sync later." only if they will. Show when data was last updated if people make decisions with it. When a request times out, offer Retry next to what failed, and keep the rest of the page usable.

---

## Optimistic Updates

Update immediately when the action nearly always succeeds and is easy to reverse: like, reorder, rename, toggle. On failure, roll back **and say so**; a silent rollback looks like a bug.

Wait for the server when being wrong is costly: payments, messages to other people, permissions, permanent deletion. Taking back a false "Done" is far worse than a second of waiting.

```js
// Shows the result at once. If the save fails: puts it back, says why where it happened, offers a retry.
async function showThenSave({ note, apply, undo, save, message }) {
  const turn = String(Number(note.dataset.turn ?? 0) + 1);
  note.dataset.turn = turn;
  note.replaceChildren();
  apply();
  try {
    await save();
  } catch {
    if (note.dataset.turn !== turn) return; // changed again since: that change has its own save
    undo();
    const retry = document.createElement("button");
    retry.type = "button";
    retry.textContent = "Try again";
    retry.addEventListener("click", () => showThenSave({ note, apply, undo, save, message }));
    note.append(message, " ", retry);
  }
}
```

`note` is an element with `role="alert"` beside the thing that changed, in the page from the start. For a switch that people flick back and forth, `saveSwitch` in [controls.md](controls.md#switch-or-checkbox) also sends the changes in order.

## Undo Beats Confirm

For reversible actions, act at once and offer "Undo" in a toast. People click through confirmation dialogs by reflex, so they protect little. Keep dialogs for what truly cannot be undone, and name the action on the button: "Delete 3 files", not "OK" (`AlertDialog`, [overlays.md](overlays.md)).

```ts
import { toast } from "@ui-sdk/vue/toast" // same path in each package: @ui-sdk/react/toast, @ui-sdk/web/toast, ...

archive(ids)
toast(`${ids.length} conversations archived`, {
  action: { label: "Undo", onAction: () => restore(ids) },
})
```

Place one `ToastRegion` near the app root; before calling `toast()` in a single component, check that the app has one. If you can't see it, confirm small things in place: the button reads "Copied" for two seconds, with `announce()`. The region pauses on hover and focus, stacks and swipes; the wording and the Undo are yours. `toast.promise(save, { loading, success, error })` turns one toast from "Saving" into the result.

When a result appears away from focus and no part announces it (a sort finished, a link copied), call `announce("Link copied")` from `@ui-sdk/core`. It writes to a shared live region that already exists.

---

## Error Messages

Say what happened, then what to do. No codes, no blame, no "Oops".

| Before | After |
| --- | --- |
| Something went wrong | Couldn't save. Check your connection, then try again. |
| Invalid input | Enter a date after 1 January 2026. |
| Error 413 | This file is 12 MB. The limit is 5 MB. |

Put the error where the problem is. A toast that disappears is the wrong place for something the user must fix.

---

## Surviving Real Content

```css
/* Flex and grid children refuse to shrink below their content by default.
   This is the usual cause of "truncate doesn't work". */
.row > .label { min-width: 0; }

/* Long URLs and emails */
.user-content { overflow-wrap: anywhere; }

/* Reserve media space to prevent layout shift (more in layout-shift.md) */
.thumb { aspect-ratio: 16 / 9; object-fit: cover; width: 100%; }

/* Page doesn't jump when a scrollbar appears */
html { scrollbar-gutter: stable; }
```

- Truncate only when the full text is reachable elsewhere. Never hide the part that distinguishes items: truncate the middle of `report-2026-final-v2.pdf`, not the end, and keep both ends of numbers checked by eye ([overflow.md](overflow.md#keep-what-tells-items-apart)).
- Translations run longer than English, often by a third or more for short labels. No fixed-width buttons.
- Format dates, numbers and money with `Intl`, never by string concatenation. `Intl.PluralRules` handles plurals; `n > 1 ? "s" : ""` does not.
- Broken avatar or image: fall back to initials or a neutral tile, never the browser's broken icon.

**In a prototype or a sample, make every state reachable.** A `?demo=` value per state (slow, empty, error), and a small floating switcher that reloads the page in it, styled apart from the product (inverted colours, a dot), in the corner the toasts don't use. People reviewing the work then judge the empty and failed screens, not only the one that loaded.

**Stress test before calling it done:** 0 items, 1 item, 200 items, a very long unbroken word, missing image, failed request.

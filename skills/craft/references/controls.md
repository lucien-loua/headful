# Choosing a Control

Switches, checkboxes, radios, segmented controls, selects and menus look alike and get mixed up: a switch on a page that still has a "Save" button at the bottom, so the change is lost on the way out; a menu whose button renames itself after the last command. Each control makes a promise about when it acts and what it holds. Pick by the promise, not by the look.

The examples use plain CSS, small functions and UI SDK's web components; the functions run once the components are defined, and in a framework once the element is mounted, with the same parts, `data-slot` attributes and CSS.

**Contents**
- [Pick by Timing, Count and Intent](#pick-by-timing-count-and-intent)
- [Switch or Checkbox](#switch-or-checkbox)
- [Segmented Control, Radios or Select](#segmented-control-radios-or-select)
- [Inside the List of a Select](#inside-the-list-of-a-select)
- [Select or Menu](#select-or-menu)
- [Show the Outcome](#show-the-outcome)
- [Without a Dependency](#without-a-dependency)
- [Check](#check)

## Pick by Timing, Count and Intent

Ask in this order: does it run a command or hold a value? Does it act now or on Save? How many can be chosen, out of how many?

| Situation | Control | Key detail |
| --- | --- | --- |
| On or off, acts at once | `Switch` | No Save button; goes back, and says so, if saving fails |
| On or off, sent with a form | `Checkbox` | Acts on Save or Submit |
| Several from a list | `CheckboxGroup`; a `Select` with `multiple` when the list is long | Checkboxes in both |
| One of 2 to 5 short, fixed options | `SegmentedControl` | All in view, one line even on a phone |
| One option, each worth reading or explaining | `RadioGroup` | A way to say "Not sure" when that is a real answer |
| One of many, long or changing options | `Select` | A check on the chosen one; a search field when the list is long |
| Commands that run at once | `Menu` | The button's label never changes |
| Views of one thing, each with its own panel | `Tabs` ([app-ui.md](app-ui.md#tabs)) | A segmented control sets a value; tabs swap a panel |

## Switch or Checkbox

The line between them is when the change takes effect. A switch acts the moment it moves, like the one on a wall, so it belongs on settings that save themselves. A checkbox is an answer in a form, and nothing happens until Save or Submit.

- **Don't mix them on one page.** Where a Save button exists, its options are checkboxes. To use switches, save each setting as it changes and remove the button.
- **One state, one control.** On or off is a single switch or checkbox, not two radios called "On" and "Off". Two radios are right when the options are two different things ("Monthly", "Yearly").
- **The label names the thing, not the action**, and stays the same in both states: "Desktop notifications", not "Enable notifications", which reads backwards once it is on.
- **A change that costs money, sends something or can't be undone isn't a switch.** Use a button that names the action, and confirm it.

Move the switch at once and save behind it. If the save fails, put it back and say why beside it: a switch that goes back in silence looks broken, and one that stays on is a lie.

```html
<div class="setting">
  <label>Weekly summary <ui-switch id="summary" aria-describedby="summary-error"><ui-switch-thumb></ui-switch-thumb></ui-switch></label>
  <p id="summary-error" class="setting-error" role="alert"></p>
</div>
```

```js
// Moves at once, saves behind, goes back if the save fails. Quick presses end on the last state.
function saveSwitch(control, save, message) {
  let saved = control.checked
  let wanted = saved
  let saving = false
  control.addEventListener("checkedchange", async ({ detail }) => {
    if (detail.reason === "imperative" && detail.source !== "agent") return // our own change, below
    wanted = detail.value
    message.textContent = ""
    if (saving) return // the loop below picks up the new state
    saving = true
    while (wanted !== saved) {
      const next = wanted
      try {
        await save(next)
        saved = next
      } catch (error) {
        if (wanted !== next) continue // already changed back by hand
        wanted = saved
        control.api.setChecked(saved, { reason: "imperative" })
        message.textContent = error.message
      }
    }
    saving = false
  })
}

saveSwitch(document.querySelector("#summary"), async (on) => {
  const response = await fetch("/api/settings", { method: "PATCH", body: JSON.stringify({ summary: on }) }).catch(() => null)
  if (!response?.ok) throw new Error("Couldn't save. Check your connection and try again.")
}, document.querySelector("#summary-error"))
```

When being wrong for a second is costly (access, security), wait for the server before moving the switch: "Saving on Toggle" in UI SDK's switch docs.

## Segmented Control, Radios or Select

All three hold one value. What differs is how much the options need to be seen.

- **Segmented control**: 2 to 5 options, a word or two each, the same for everyone ("Day", "Week", "Month"). Every choice is in view and one press away. The arrow keys choose as they move, so whatever it changes must be quick.
- **Select**: more options, longer labels, or options that come from data (people, dates, things the user created). The control keeps its size whatever the list becomes.
- **Radios**: the options deserve to be read side by side before choosing: a plan, a delivery speed, a survey answer. Each can have a line of explanation under it.

Test a segmented control with its longest translation at 320px wide. If a label wraps or is cut, it is a select. Equal columns keep the segments still and make each one easy to hit:

```html
<ui-segmented-control class="segments" aria-label="Period" default-value="week">
  <ui-segmented-control-item value="day">Day</ui-segmented-control-item>
  <ui-segmented-control-item value="week">Week</ui-segmented-control-item>
  <ui-segmented-control-item value="month">Month</ui-segmented-control-item>
</ui-segmented-control>
```

```css
.segments { display: inline-grid; grid-auto-flow: column; grid-auto-columns: 1fr; }
.segments [data-slot="segmented-control-item"] { min-height: 40px; padding-inline: 12px; display: grid; place-items: center; white-space: nowrap; }
.segments [data-slot="segmented-control-item"][data-checked] { background: var(--popover); }
```

**A radio can't be unchosen.** Pressing it again does nothing, so someone who picked by mistake, or has no answer, is stuck. When "none" is a real answer, offer it as an option: "Not sure", "No preference", "Prefer not to say". Choose the starting state on purpose too:

- A safe, common default (standard delivery): check it.
- An answer you would be putting in someone's mouth (a survey, a consent, a plan that costs more): start with nothing checked, and ask for an answer on submit only if you need one.

A select's trigger takes the width of its column, not of the chosen option, or the controls beside it move at each choice ([layout-shift.md](layout-shift.md)). A long option is cut inside it:

```css
.select-trigger { display: flex; align-items: center; justify-content: space-between; gap: 8px; width: 100%; max-width: 240px; min-height: 40px; }
.select-trigger [data-slot="select-value"] { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
```

## Inside the List of a Select

The marks in the list say how many can be chosen, before anyone tries:

- **One choice**: a check at the end of the chosen row. No radio circles: the list already closes on the first choice, and a column of empty circles is noise.
- **Several choices**: a checkbox at the start of every row, empty ones included, and the list stays open.

The boxes are drawings. The option itself is what is selected, so a real checkbox inside it would be a second control that screen readers announce or skip.

```html
<ui-select class="one" default-value="fr">
  <ui-select-trigger><button class="select-trigger" aria-label="Language"><ui-select-value></ui-select-value><span aria-hidden="true">▾</span></button></ui-select-trigger>
  <ui-select-content>
    <ui-select-item value="en">English<ui-select-item-indicator>✓</ui-select-item-indicator></ui-select-item>
    <ui-select-item value="fr">French<ui-select-item-indicator>✓</ui-select-item-indicator></ui-select-item>
  </ui-select-content>
</ui-select>

<ui-select class="several" multiple default-value="paid">
  <ui-select-trigger><button class="select-trigger" aria-label="Status"><ui-select-value max-labels="2"></ui-select-value><span aria-hidden="true">▾</span></button></ui-select-trigger>
  <ui-select-content>
    <ui-select-item value="paid" label="Paid"><span class="box" aria-hidden="true"></span>Paid</ui-select-item>
    <ui-select-item value="overdue" label="Overdue"><span class="box" aria-hidden="true"></span>Overdue</ui-select-item>
    <ui-select-item value="draft" label="Draft"><span class="box" aria-hidden="true"></span>Draft</ui-select-item>
  </ui-select-content>
</ui-select>
```

```css
[data-slot="select-item"] { display: flex; align-items: center; gap: 8px; min-height: 36px; padding-inline: 12px; }
[data-slot="select-item-indicator"] { margin-inline-start: auto; } /* the check, at the end */

.box { display: grid; place-items: center; flex: none; width: 16px; height: 16px; box-sizing: border-box; border: 1px solid var(--input); border-radius: 4px; }
[data-selected] > .box { border-color: var(--primary); background: var(--primary); color: var(--primary-foreground); }
[data-selected] > .box::before { content: "✓" / ""; font-size: 12px; line-height: 1; }
@media (forced-colors: active) { [data-selected] > .box { border-color: Highlight; background: Highlight; color: HighlightText; forced-color-adjust: none; } }
```

**A long list gets a search field.** Past about 10 options, and always for countries, time zones and people, put the field at the top of the list, outside the part that scrolls. Say so when nothing matches, in words that name what was searched:

```html
<ui-select class="country" placeholder="Select a country">
  <ui-select-trigger><button class="select-trigger" aria-label="Country"><ui-select-value></ui-select-value><span aria-hidden="true">▾</span></button></ui-select-trigger>
  <ui-select-content>
    <ui-select-input><input aria-label="Search countries" placeholder="Search countries…"></ui-select-input>
    <ui-select-empty>No country matches. Check the spelling.</ui-select-empty>
    <ui-select-list class="options">
      <!-- one per country: -->
      <ui-select-item value="ca">Canada<ui-select-item-indicator>✓</ui-select-item-indicator></ui-select-item>
    </ui-select-list>
  </ui-select-content>
</ui-select>
```

```css
.options { display: block; max-height: 280px; overflow-y: auto; overscroll-behavior: contain; }
```

**A list of one choice opens over its field**, with the chosen option on the value, as a select does on macOS: the eye stays where it was, and the neighbouring options are one row away. Set `align-item-with-trigger` on the content. UI SDK opens the list below the field instead when it was opened by touch, or when the list wouldn't fit above and below; with `presentation="auto"` as well, a phone gets a sheet ([overlays.md](overlays.md#build-them-on-ui-sdk)). Two details make it land:

- The option's text starts where the value's does: the list's padding plus the option's equals the field's border plus its padding (4 + 9 = 1 + 12).
- It fades in place, in 100ms. Growing from a corner would slide the option off the value while it opens, and a fade with nothing moving reads as a wait at a menu's 180ms.

Keep the list below the field when several can be chosen, since no one option stands for the value, and when it has a search field: the field to type in would open above the value, and the list would jump below the field as soon as the typing hides the chosen option.

```html
<ui-select class="one" default-value="fr">
  <ui-select-trigger><button class="select-trigger" aria-label="Language"><ui-select-value></ui-select-value><span aria-hidden="true">▾</span></button></ui-select-trigger>
  <ui-select-content align-item-with-trigger>
    <ui-select-item value="en">English<ui-select-item-indicator>✓</ui-select-item-indicator></ui-select-item>
    <ui-select-item value="fr">French<ui-select-item-indicator>✓</ui-select-item-indicator></ui-select-item>
    <ui-select-item value="de">German<ui-select-item-indicator>✓</ui-select-item-indicator></ui-select-item>
  </ui-select-content>
</ui-select>
```

```css
.select-trigger { border: 1px solid var(--input); padding-inline: 12px 10px; }
[data-slot="select-content"] { padding: 4px; }
[data-slot="select-item"] { padding-inline: 9px; } /* 4 + 9 = 1 + 12 */
[data-slot="select-content"][align-item-with-trigger] { transition-duration: 100ms; }
[data-slot="select-content"][align-item-with-trigger]:is([data-starting-style], [data-ending-style]) { scale: 1; }
```

## Select or Menu

The two open the same way and mean opposite things. A select **holds a value**: the choice shows in the field and stays there. A menu **holds commands**: pressing one runs it, and the button goes on saying "Actions" or showing "⋯". If the label should change after a choice, it is a select.

A menu can carry settings that act at once (a checked "Show archived", a sort order) with UI SDK's `MenuCheckboxItem` and `MenuRadioGroup`. Its button still keeps its label. When people need to see the current value without opening it, use a select.

**Beside a main button**, a menu holds the other ways to do the same job: "Send", with "Schedule send…" and "Save draft" behind a small arrow. The main button always does the most common thing, and the arrow has its own name:

```html
<div class="split" role="group" aria-label="Send message">
  <button class="split-main" type="button">Send</button>
  <ui-menu>
    <ui-menu-trigger><button class="split-more" type="button" aria-label="More ways to send"><span aria-hidden="true">▾</span></button></ui-menu-trigger>
    <ui-menu-content align="end">
      <ui-menu-item value="schedule">Schedule send…</ui-menu-item>
      <ui-menu-item value="draft">Save draft</ui-menu-item>
    </ui-menu-content>
  </ui-menu>
</div>
```

```css
.split { display: inline-flex; }
.split > .split-main { border-start-end-radius: 0; border-end-end-radius: 0; }
.split .split-more { min-width: 40px; border-start-start-radius: 0; border-end-start-radius: 0; margin-inline-start: 1px; } /* a thin gap reads as two targets */
.split :focus-visible { position: relative; z-index: 1; } /* the ring stays above the neighbour */
```

Two buttons, two tab stops. Nothing destructive goes in there: a slip on the arrow is too easy.

## Show the Outcome

A control that works in silence leaves people wondering. Show the result where it will really happen:

- **Where the change is visible** (a theme, a density, a filter), the change is the answer. Add nothing.
- **Where it happens later or elsewhere**, give a sample at once. Turning on desktop notifications sends one:

```js
async function setNotifications(on) {
  if (!on) return
  if (!("Notification" in window)) throw new Error("This browser can't show notifications.")
  const answer = await Notification.requestPermission() // first, straight from the press
  if (answer === "denied") throw new Error("Notifications are blocked. Allow them in your browser's settings for this site.")
  if (answer !== "granted") throw new Error("Your browser needs your permission to show notifications.")
  new Notification("Notifications are on", { body: "New messages will look like this." })
}
```

  Pass it to `saveSwitch` above, with the request to your server after the permission: a refusal then puts the switch back with its reason. On Android and in iOS home-screen apps, the sample goes through the service worker (`registration.showNotification()`), because `new Notification()` throws there.

- **Where it takes time**, a toast follows it from start to end, since the menu that started it has closed:

```js
import { toast } from "@ui-sdk/web/toast"

document.querySelector("#report-menu").addEventListener("action", ({ detail }) => {
  if (detail.value !== "export") return
  toast.promise(exportData, {
    loading: "Exporting data…",
    success: "Data exported",
    error: { title: "Couldn't export the data", description: "Check your connection and try again." },
  })
})
```

Don't toast a switch that moved: the switch says it ([overlays.md](overlays.md#toasts)).

## Without a Dependency

| Control | Native |
| --- | --- |
| Switch | `<input type="checkbox" role="switch">`, with the thumb drawn in CSS |
| Checkbox, radios | `<input type="checkbox">`, `<input type="radio">` with one `name`, in a `<fieldset>` with a `<legend>` |
| Segmented control | The same radios, each inside its `<label>`, the input hidden from sight only; style `label:has(:checked)`, and the ring on `label:has(:focus)`: WebKit drops `:focus-visible` once the arrow keys move to the next radio |
| Select | `<select>`; typing finds an option, so it copes with a long list. It grows to its longest option: give it a width |
| Several choices | A checkbox list, not `<select multiple>`, which drops the whole selection on a plain click |
| Menu | Buttons in a `popover` ([overlays.md](overlays.md#without-a-dependency)) |

## Check

- On every page with a Save button: no switch. On every page without one: each change survives a reload.
- Turn the network off and move a switch: it goes back and says why. Press it three times fast: the server ends with what the screen shows.
- Choose the longest option of each select: nothing beside it moves.
- Open each select of one choice with the mouse: the chosen option lands on the value, text on text, and doesn't move while it fades in.
- Search for "zzz" in each long list: it says nothing matches.
- From the keyboard: Tab reaches a group once, the arrows move inside it, Space flips a switch, Escape closes a list without changing the value.

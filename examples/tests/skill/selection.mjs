// data.md, "Rows as Links" and "The gestures people already know": one delegated click opens a row, ⌘-click
// toggles it, Shift-click selects the range from the anchor (and shrinks it again), selecting text opens
// nothing and a box keeps its own click. Both snippets run as written, on UI SDK's CheckboxGroup.
import { read, section, blocks, inBoth, open } from "./lib.mjs"

const data = read("references/data.md")
const click = blocks(section(data, "A sticky cell stops the stretched link", "## Selecting Many"), "js")[0]
const model = blocks(section(data, "### The gestures people already know", "## Search"), "js")[0]

const rows = Array.from({ length: 6 }, (_, n) => n + 1).map((i) => `<tr data-id="${i}">
<td class="c"><ui-checkbox value="${i}" aria-label="Select row ${i}"><ui-checkbox-indicator>✓</ui-checkbox-indicator></ui-checkbox></td>
<td><a href="?row=${i}">Row ${i}</a></td><td class="far">Text ${i} to copy</td></tr>`).join("")
const page = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<script type="module" src="/ui-sdk/web/web.js"></script>
<style>td { padding: 10px; } ui-checkbox { display: inline-block; width: 18px; height: 18px; border: 1px solid; }</style></head><body>
<ui-checkbox-group id="selection" aria-label="Rows"><table><tbody id="rows">${rows}</tbody></table></ui-checkbox-group>
<script type="module">
const rows = document.getElementById("rows"), selection = document.getElementById("selection")
window.opened = []
const openRow = (id) => opened.push(id)
const setSelection = (v) => { selection.value = v }
${model}
${click}
window.ready = true
</script></body></html>`

await inBoth(async ({ browser, ok }) => {
  const p = await open(browser, { "/": page })
  await p.waitForFunction(() => window.ready && customElements.get("ui-checkbox-group"))
  const selected = () => p.evaluate(() => (selection.value ?? []).slice().sort().join(","))
  const opened = () => p.evaluate(() => opened.join())
  const far = (i) => `tr[data-id="${i}"] .far`
  const toggle = "ControlOrMeta" // ⌘ on a Mac, where Ctrl-click is a right click

  await p.click(far(2), { modifiers: [toggle] })
  ok(await selected() === "2", `⌘-click selects (${await selected()})`)
  await p.click(far(5), { modifiers: ["Shift"] })
  ok(await selected() === "2,3,4,5", `Shift-click selects the range from the anchor (${await selected()})`)
  await p.click(far(3), { modifiers: ["Shift"] })
  ok(await selected() === "2,3", `extending again shrinks the range (${await selected()})`)
  await p.click(far(6), { modifiers: [toggle] }); await p.click(far(5), { modifiers: ["Shift"] })
  ok(await selected() === "2,3,5,6", `a new anchor keeps what was selected (${await selected()})`)
  await p.click(far(2), { modifiers: [toggle] })
  ok(await selected() === "3,5,6", `⌘-click takes a row out (${await selected()})`)
  ok(await opened() === "", "none of these opened a row")

  await p.evaluate(() => getSelection().removeAllRanges())
  await p.click(far(1))
  ok(await opened() === "1", `a plain click opens the row (${await opened()})`)

  const box = await p.locator(far(4)).boundingBox()
  await p.mouse.move(box.x + 4, box.y + box.height / 2); await p.mouse.down()
  await p.mouse.move(box.x + box.width - 4, box.y + box.height / 2, { steps: 5 }); await p.mouse.up()
  ok(await opened() === "1", "selecting text to copy opens nothing")

  await p.evaluate(() => getSelection().removeAllRanges())
  await p.click('tr[data-id="1"] ui-checkbox')
  ok(await opened() === "1" && (await selected()).split(",").includes("1"), `a box keeps its own click (${await selected()})`)
  await p.click('tr[data-id="2"] a', { modifiers: [toggle] }).catch(() => {})
  ok(await opened() === "1" && !(await selected()).split(",").includes("2"), "the link's own modified click stays the browser's")
  ok(!p.errors.length, `no errors (${p.errors.join()})`)
  await p.context().close()
})

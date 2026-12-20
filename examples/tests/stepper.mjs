import { chromium, webkit } from "playwright";
const out = "tests/shots";
for (const [name, type] of [["chromium", chromium], ["webkit", webkit]]) {
  const b = await type.launch(); let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; if (!c) console.log("FAIL", name, m) };
  for (const scheme of ["light", "dark"]) {
    const p = await b.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: scheme, deviceScaleFactor: 2 });
    await p.goto("http://localhost:8771/event/"); await p.waitForTimeout(600);
    const g = await p.evaluate(() => {
      const group = document.querySelector("ui-number-input-group").getBoundingClientRect();
      const [dec, inc] = [...document.querySelectorAll("ui-number-input-group .btn")].map(e => e.getBoundingClientRect());
      const input = document.querySelector("#quantity-input").getBoundingClientRect();
      const cs = getComputedStyle(document.querySelector("ui-number-input-group .btn"));
      return { group: [group.left, group.top, group.width, group.height], dec: [dec.left, dec.top, dec.width, dec.height], inc: [inc.right, inc.width], input: input.width, radius: cs.borderTopLeftRadius, shadow: cs.boxShadow };
    });
    ok(g.group[3] === 40, `group 40 tall ${g.group}`);
    ok(g.dec[2] === 32 && g.dec[3] === 32 && g.inc[1] === 32, `buttons 32 ${JSON.stringify(g)}`);
    ok(Math.abs(g.dec[0] - g.group[0] - 4) < 0.5 && Math.abs(g.dec[1] - g.group[1] - 4) < 0.5 && Math.abs(g.group[0] + g.group[2] - g.inc[0] - 4) < 0.5, `inset 4 on each side ${JSON.stringify(g)}`);
    ok(g.radius === "6px" && g.shadow === "none", `ghost, 6px ${g.radius} ${g.shadow}`);
    // keyboard: arrow up in the field, then ring on the group
    await p.focus("#quantity-input"); await p.keyboard.press("ArrowUp");
    ok(await p.inputValue("#quantity-input") === "2", "ArrowUp adds one");
    await p.keyboard.press("Shift+Tab"); await p.keyboard.press("Tab");
    ok(await p.evaluate(() => getComputedStyle(document.querySelector("ui-number-input-group")).outlineStyle) === "solid", "ring on the whole control");
    // press: no scale
    const inc = p.locator("ui-number-input-increment .btn"); const box = await inc.boundingBox();
    await p.mouse.move(box.x + 16, box.y + 16); await p.mouse.down(); await p.waitForTimeout(150);
    ok(await inc.evaluate(e => getComputedStyle(e).scale) !== "0.96", "no press scale"); await p.mouse.up();
    // hit area: 4px above the button still hits it
    const hit = await p.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest("button")?.getAttribute("aria-label"), { x: box.x + 16, y: box.y - 3 });
    ok(hit === "One ticket more", `hit 3px above: ${hit}`);
    await p.mouse.move(0, 0);
    await p.locator(".order-foot").screenshot({ path: `${out}/foot2-${scheme}-${name}.png` });
    await p.close();
  }
  console.log(name, `${pass}/${pass + fail}`); await b.close();
}

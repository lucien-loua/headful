import { chromium, webkit } from "playwright";
// Chromium and WebKit headless; CLASSIC=1 adds Chromium with classic scrollbars, which needs a real window (off screen)
const runs = [[chromium, {}], [webkit, {}], ...(process.env.CLASSIC ? [[chromium, { headless: false, args: ["--disable-features=OverlayScrollbar", "--window-position=-2400,0"] }]] : [])];
for (const [e, opts] of runs) {
  const tag = e.name() + (opts.headless === false ? " classic" : "");
  const b = await e.launch(opts); const p = await b.newPage({ viewport: { width: 1280, height: 420 }, colorScheme: "dark" });
  let pass = 0, fail = 0; const ok = (c, n, x = "") => { c ? pass++ : fail++; if (!c) console.log("FAIL", tag, n, x) };
  await p.goto("http://localhost:8771/invoices/"); await p.waitForSelector("#rows tr[data-id]");
  await p.click("h1"); await p.keyboard.press("Shift+Slash"); await p.waitForTimeout(500);
  const m = () => p.evaluate(() => { const c = document.querySelector("#shortcuts ui-dialog-content"), vp = c.querySelector("ui-scroll-area-viewport"), cs = getComputedStyle(vp), bar = c.querySelector("ui-scroll-area-scrollbar"), r = c.getBoundingClientRect(), br = bar.getBoundingClientRect();
    const px = (v) => { const n = [...v.matchAll(/(-?[\d.]+)px/g)].map(x => +x[1]); return Math.min(...n) + "px" };
    return { start: px(cs.getPropertyValue("--fade-start")), end: px(cs.getPropertyValue("--fade-end")), mask: cs.maskImage.slice(0, 40), head: getComputedStyle(c.querySelector(".dialog-head")).boxShadow, barGap: Math.round(r.bottom - br.bottom), radius: parseFloat(getComputedStyle(c).borderBottomRightRadius) } });
  const top = await m();
  ok(top.start === "0px" && top.end === "24px", "at the top: no fade above, a fade below", JSON.stringify(top));
  ok(top.head === "none", "no line under the head", top.head);
  ok(top.barGap >= top.radius, "the bar stops before the rounded corner", JSON.stringify(top));
  await p.evaluate(() => { document.querySelector("#shortcuts ui-scroll-area-viewport").scrollTop = 10 }); await p.waitForTimeout(150);
  const near = await m(); ok(near.start === "10px", "the top fade grows with the scroll", near.start);
  await p.evaluate(() => { document.querySelector("#shortcuts ui-scroll-area-viewport").scrollTop = 150 }); await p.waitForTimeout(150);
  const mid = await m(); ok(mid.start === "24px" && mid.end === "24px", "in the middle: both fades", JSON.stringify(mid));
  await p.mouse.move(640, 250); await p.waitForTimeout(150);
  await p.screenshot({ path: `tests/shots/fade-mid-${tag.replace(" ", "-")}.png`, clip: { x: 400, y: 0, width: 480, height: 420 } });
  await p.evaluate(() => { const v = document.querySelector("#shortcuts ui-scroll-area-viewport"); v.scrollTop = v.scrollHeight }); await p.waitForTimeout(150);
  const end = await m(); ok(end.end === "0px" && end.start === "24px", "at the bottom: no fade below", JSON.stringify(end));
  await p.screenshot({ path: `tests/shots/fade-end-${tag.replace(" ", "-")}.png`, clip: { x: 400, y: 0, width: 480, height: 420 } });
  const thumb = await p.evaluate(() => { const c = document.querySelector("#shortcuts ui-dialog-content"), th = c.querySelector("ui-scroll-area-thumb"), s = getComputedStyle(th, "::before"), tr = th.getBoundingClientRect(), r = c.getBoundingClientRect(); const bottom = tr.top + parseFloat(s.top) + parseFloat(s.height); return Math.round(r.bottom - bottom) });
  ok(thumb >= 20, "at the end, the drawn thumb clears the corner", thumb);
  console.log(tag, `${pass}/${pass + fail}`); await b.close();
}

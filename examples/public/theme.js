// Loaded in <head>, before the first paint.

// UI SDK's preferencesScript([colorScheme, density]) for the preferences src/shared/preferences.js creates, generated once and pasted
// here, as a server would write it: it puts saved choices on <html data-color-scheme data-density>, so a dark theme
// never flashes white. Generate it again if their options change.
(function(r,p){var t=document.currentScript,e=t&&t.parentElement;for(var j=0;j<p.length;j++){try{var x=p[j],s=x[0]?r(x[0],x[1]):null;if(x[4].indexOf(s)<0)s=x[5];var o=x[3]?document.documentElement:e;if(o)o.setAttribute(x[2],s)}catch(n){}}})(function(k,i){var c=window.__uiSdkStorage||(window.__uiSdkStorage={}),n=k+":"+i;if(!(n in c)){var s=null;try{if(k==="cookie"){var m=("; "+document.cookie).split("; "+encodeURIComponent(i)+"=");if(m.length>1)s=decodeURIComponent(m[1].split(";")[0])}else s=(k==="local"?localStorage:sessionStorage).getItem(i)}catch(e){}c[n]=s}return c[n]},[["local","examples:color-scheme","data-color-scheme",true,["system","light","dark"],"system"],["local","examples:density","data-density",true,["comfortable","compact"],"comfortable"]]);

(() => {
  // shadcn themes keep their dark values under .dark; src/shared/preferences.js keeps it in step once UI SDK loads
  const root = document.documentElement
  const scheme = root.dataset.colorScheme
  root.classList.toggle("dark", scheme === "dark" || (scheme === "system" && matchMedia("(prefers-color-scheme: dark)").matches))

  // Drawn scroll bars follow the system setting: shown like a classic bar, or only while scrolling.
  // Registered before UI SDK loads, or its own registration makes them non-inherited (scrollbars.md).
  for (const axis of ["y", "x"]) {
    try { CSS.registerProperty({ name: `--scroll-area-progress-${axis}`, syntax: "<number>", inherits: true, initialValue: "0" }) } catch {}
  }
  function drawsClassicBars() {
    const probe = document.createElement("div")
    probe.style.cssText = "position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll"
    document.body.append(probe)
    const classic = probe.offsetWidth - probe.clientWidth > 0
    probe.remove()
    return classic
  }
  function followBars() {
    const type = drawsClassicBars() ? "auto" : "scroll"
    for (const area of document.querySelectorAll("ui-scroll-area.thin-bars")) area.setAttribute("type", type)
  }
  window.followBars = followBars
  document.addEventListener("DOMContentLoaded", followBars)
  addEventListener("resize", followBars)
  addEventListener("focus", followBars) // a mouse plugged in while the window was in the background

})()

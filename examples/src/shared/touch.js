// iOS Safari shows :active only on pages that listen for touches. One passive listener that does nothing turns it on,
// so every press state in the CSS shows the moment a finger lands, not after it lifts. It never delays scrolling.
document.addEventListener("touchstart", () => {}, { passive: true })

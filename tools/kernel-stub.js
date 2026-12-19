// Just enough of a browser for tools/catalogue.sh to load every kernel in macOS's JavaScriptCore and read its static meta.
// Nothing here runs in a page.
var reg = {};
var HTMLElement = class {};
var customElements = { get: t => reg[t], define: (t, c) => { reg[t] = c; } };
var noop = () => {};
var document = { addEventListener: noop, removeEventListener: noop, createElement: () => ({ style: {}, setAttribute: noop, append: noop }), querySelectorAll: () => [], documentElement: {} };
var window = globalThis; var addEventListener = noop; var removeEventListener = noop;
var CustomEvent = class { constructor(t, o) { this.type = t; Object.assign(this, o); } };
var requestAnimationFrame = noop, cancelAnimationFrame = noop, matchMedia = () => ({ matches: false, addEventListener: noop });
var ResizeObserver = class { observe() {} disconnect() {} }, IntersectionObserver = ResizeObserver, MutationObserver = ResizeObserver;
var navigator = {}, localStorage = { getItem: () => null, setItem: noop }, performance = { now: () => 0 }, setTimeout = noop, clearTimeout = noop, setInterval = noop, clearInterval = noop;

// ==UserScript==
// @name           Arrow keys in the Ctrl+Tab tray
// @description    While the Ctrl+Tab tray is open: Left/Up = previous tab, Right/Down = next tab (Tab / Shift+Tab still work).
// ==/UserScript==

// Note: macOS uses Ctrl+Arrow for Mission Control / switching desktops by default. Those keys never
// reach Zen unless they're turned off in System Settings > Keyboard > Keyboard Shortcuts > Mission Control.
(function () {
  const STEP = { ArrowLeft: false, ArrowUp: false, ArrowRight: true, ArrowDown: true };

  // Capture phase on the window: runs before the page gets the key, so the page doesn't also
  // scroll / move its text cursor.
  window.addEventListener(
    "keydown",
    event => {
      if (!(event.key in STEP) || event.altKey || event.metaKey || !window.ctrlTab?.isOpen) {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      try {
        ctrlTab.advanceFocus(STEP[event.key]);
      } catch (e) {
        console.error("proj_arc ctrltab-arrows failed", e);
      }
    },
    true
  );
})();

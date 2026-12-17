// ==UserScript==
// @name           Smaller "little window" for links from other apps
// @description    One-time: sets the size Zen opens link popups at (from Slack, Mail, etc.) to 1000x650. Zen keeps remembering any size you drag it to afterwards.
// ==/UserScript==

// To change the size again: set projarc.littleWindow.width / .height in about:config, set
// projarc.littleWindow.sizeApplied to false, restart Zen. Or just drag the popup's edge.
(function () {
  const DONE = "projarc.littleWindow.sizeApplied";
  if (Services.prefs.getBoolPref(DONE, false)) {
    return;
  }
  Services.prefs.setBoolPref(DONE, true);
  const width = Services.prefs.getIntPref("projarc.littleWindow.width", 1000);
  const height = Services.prefs.getIntPref("projarc.littleWindow.height", 650);
  // Same storage Zen's ZenLittleWindow.rememberWindowSize() uses.
  const URL = "chrome://browser/content/browser.xhtml";
  Services.xulStore.setValue(URL, "zen-little-window", "width", String(width));
  Services.xulStore.setValue(URL, "zen-little-window", "height", String(height));
  console.log(`proj_arc little-window-size: set to ${width}x${height}`);
})();

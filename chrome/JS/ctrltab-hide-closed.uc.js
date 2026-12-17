// ==UserScript==
// @name           Ctrl+Tab tray: hide tabs you closed
// @description    Pinned tabs / Favorites closed with Cmd+W (unloaded, still in the sidebar) stay out of the Ctrl+Tab tray until you open them again. Like Arc.
// ==/UserScript==

// Tabs unloaded by a restart or by tab-archive still show in the tray (they're "open", just asleep).
// Only tabs YOU closed (Cmd+W, middle-click, "Unload tab", "Unload space") are hidden.
// The mark is saved in the session, so it survives restarts.
(function () {
  const KEY = "projarc-closed";
  const SS = SessionStore;

  const isClosed = tab => {
    try {
      return !!SS.getCustomTabValue(tab, KEY);
    } catch {
      return false;
    }
  };

  // 1. Mark tabs the user explicitly unloads (Zen's Cmd+W on a pinned tab ends up here).
  const origUnload = gBrowser.explicitUnloadTabs;
  gBrowser.explicitUnloadTabs = async function (tabs, ...rest) {
    const list = [...(tabs || [])];
    const result = await origUnload.call(this, tabs, ...rest);
    for (const tab of list) {
      try {
        if (!tab.closing && tab.isConnected && tab.hasAttribute("pending") && !tab.selected) {
          SS.setCustomTabValue(tab, KEY, "1");
        }
      } catch (e) {
        console.error("proj_arc ctrltab-hide-closed: mark failed", e);
      }
    }
    return result;
  };

  // 2. Opening the tab again makes it "open" again.
  const unmark = tab => {
    try {
      if (isClosed(tab)) {
        SS.deleteCustomTabValue(tab, KEY);
      }
    } catch {}
  };
  gBrowser.tabContainer.addEventListener("TabSelect", e => unmark(e.target));

  // 3. Leave marked tabs out of the tray (also out of the quick Ctrl+Tab flip).
  const proto = Object.getPrototypeOf(ctrlTab);
  const desc =
    Object.getOwnPropertyDescriptor(ctrlTab, "tabList") ||
    Object.getOwnPropertyDescriptor(proto, "tabList");
  if (!desc?.get) {
    console.error("proj_arc ctrltab-hide-closed: ctrlTab.tabList not found");
    return;
  }
  Object.defineProperty(ctrlTab, "tabList", {
    configurable: true,
    get() {
      return desc.get.call(this).filter(tab => tab.selected || !isClosed(tab));
    },
  });

  // 4. Optional fresh start: set projarc.ctrlTab.closeAllOnce to true in about:config and restart.
  //    On that start every pinned tab + Favorite in all spaces is "closed" like Cmd+W (unloaded,
  //    stays pinned), except the tab on screen, so the tray starts empty. Then the pref turns off.
  const ONCE_PREF = "projarc.ctrlTab.closeAllOnce";
  if (Services.prefs.getBoolPref(ONCE_PREF, false)) {
    Services.prefs.setBoolPref(ONCE_PREF, false);
    (async () => {
      await window.delayedStartupPromise;
      await gZenWorkspaces.promiseInitialized;
      await SessionStore.promiseAllWindowsRestored;
      const tabs = (gZenWorkspaces.allStoredTabs || gBrowser.tabs).filter(
        tab =>
          (tab.pinned || tab.hasAttribute("zen-essential")) &&
          !tab.selected &&
          !tab.closing &&
          !tab.hasAttribute("zen-empty-tab") &&
          !tab.soundPlaying
      );
      let unloaded = 0;
      for (const tab of tabs) {
        if (!tab.hasAttribute("pending") && tab.linkedPanel && gBrowser.discardBrowser(tab)) {
          unloaded++;
        }
        SS.setCustomTabValue(tab, KEY, "1");
      }
      console.log(`proj_arc ctrltab-hide-closed: fresh start, closed ${tabs.length} pinned/Favorite tabs (${unloaded} were loaded)`);
    })().catch(e => console.error("proj_arc ctrltab-hide-closed: fresh start failed", e));
  }
})();

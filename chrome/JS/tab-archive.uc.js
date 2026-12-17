// ==UserScript==
// @name           Arc-style tab archive
// @description    Unloads tabs you haven't viewed for a while (pinned + Favorites stay in the sidebar), and closes old unpinned tabs like Arc's 12h archive.
// ==/UserScript==

// Settings (about:config, read on every check, no restart needed):
//   projarc.archive.unloadMinutes   unload any tab not viewed for this long   (default 60, 0 = off)
//   projarc.archive.closeHours      close UNPINNED tabs not viewed this long  (default 12, 0 = off)
// Closed tabs stay in History (Cmd+Y) and "Recently Closed Tabs".
// Never touched: the current tab, its split-view partners, tabs playing sound / using camera, mic
// or screen sharing, pages that would ask "leave page?", Glance and live-folder tabs.
(function () {
  const CHECK_EVERY_MS = 5 * 60 * 1000;
  const FIRST_CHECK_MS = 2 * 60 * 1000;

  const prefInt = (name, def) => {
    try {
      return Services.prefs.getIntPref(name, def);
    } catch {
      return def;
    }
  };

  function inVisibleSplit(tab) {
    const group = tab.group;
    return !!(group?.hasAttribute?.("split-view-group") && group.tabs?.some(t => t.selected));
  }

  function busy(tab) {
    return (
      tab.selected ||
      tab.closing ||
      tab.multiselected ||
      tab.hasAttribute("zen-empty-tab") ||
      tab.hasAttribute("zen-glance-tab") ||
      tab.hasAttribute("glance-id") ||
      tab.hasAttribute("zen-live-folder-item-id") ||
      tab.soundPlaying ||
      tab.hasAttribute("pictureinpicture") ||
      !!tab._sharingState?.webRTC ||
      inVisibleSplit(tab)
    );
  }

  // True if closing/unloading would show a "leave page?" prompt.
  function wouldPrompt(tab) {
    try {
      return !tab.linkedBrowser.permitUnload("dontUnload").permitUnload;
    } catch {
      return true;
    }
  }

  function run(now = Date.now()) {
    const unloadMin = prefInt("projarc.archive.unloadMinutes", 60);
    const closeHours = prefInt("projarc.archive.closeHours", 12);
    const tabs = window.gZenWorkspaces?.allStoredTabs || gBrowser.tabs;
    const result = { unloaded: [], closed: [] };

    for (const tab of [...tabs]) {
      if (busy(tab)) {
        continue;
      }
      const idleMs = now - tab.lastAccessed;
      const loaded = !tab.hasAttribute("pending") && !!tab.linkedPanel;
      const pinnedLike = tab.pinned || tab.hasAttribute("zen-essential");

      if (!pinnedLike && closeHours > 0 && idleMs > closeHours * 3600e3) {
        if (loaded && wouldPrompt(tab)) {
          continue;
        }
        result.closed.push(tab.label);
        gBrowser.removeTab(tab, { animate: false, skipPermitUnload: true, closeWindowWithLastTab: false });
        continue;
      }
      if (loaded && unloadMin > 0 && idleMs > unloadMin * 60e3) {
        // Non-forced discard: Firefox itself refuses tabs with open dialogs or "leave page?" handlers.
        if (gBrowser.discardBrowser(tab)) {
          result.unloaded.push(tab.label);
        }
      }
    }
    if (result.unloaded.length || result.closed.length) {
      console.log("proj_arc tab-archive:", result);
    }
    return result;
  }

  function safeRun() {
    try {
      run();
    } catch (e) {
      console.error("proj_arc tab-archive failed", e);
    }
  }

  window.__projArcArchiveRun = run; // for testing
  setTimeout(() => {
    safeRun();
    setInterval(safeRun, CHECK_EVERY_MS);
  }, FIRST_CHECK_MS);
})();

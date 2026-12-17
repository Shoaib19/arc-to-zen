// ==UserScript==
// @name           Essential close -> most recent tab in current space
// @description    Closing an Essential (favorite) tab selects the most recently used tab in the active space, like Arc.
// ==/UserScript==

// Why: Essentials have no zen-workspace-id. Zen's getTabsToExclude(tab) compares every
// tab's space against the closed tab's space (null), so all normal tabs get excluded and
// Zen falls back to its empty tab. For Essentials we use the active space instead.
(function () {
  function patch() {
    const ws = window.gZenWorkspaces;
    if (!ws || typeof ws.getTabsToExclude !== "function") {
      return false;
    }
    if (ws.__projArcEssentialClosePatched) {
      return true;
    }
    const original = ws.getTabsToExclude;
    ws.getTabsToExclude = function (aTab) {
      try {
        if (aTab?.hasAttribute?.("zen-essential")) {
          const active = this.getActiveWorkspaceFromCache?.();
          if (active?.uuid) {
            const containerId = aTab.getAttribute("usercontextid") ?? "0";
            return gBrowser.tabs.filter(
              tab =>
                !this._shouldShowTab(tab, active.uuid, containerId, this._workspaceCache) &&
                !tab.hasAttribute("zen-empty-tab")
            );
          }
        }
      } catch (e) {
        console.error("proj_arc essential-close-mru: falling back to Zen default", e);
      }
      return original.call(this, aTab);
    };
    ws.__projArcEssentialClosePatched = true;
    return true;
  }

  if (!patch()) {
    window.addEventListener("load", patch, { once: true });
  }
})();

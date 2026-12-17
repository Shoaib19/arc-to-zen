// ==UserScript==
// @name           One-time: restore Arc pinned-tab order
// @description    Sorts pinned tabs/folders in each imported space to match Arc's sidebar order (chrome/resources/arc-order.json).
// @onlyonce
// ==/UserScript==

// Runs once per profile: sets pref "projarc.pinnedOrder.done" after success, then does nothing.
// To run again (e.g. after a re-import): about:config -> delete that pref -> restart Zen.
//
// Matching: tabs by the URL they were pinned with (falls back to current URL), folders by name.
// Items Arc doesn't know (pinned later in Zen, renamed folders) keep their relative order, after the known ones.
(async function () {
  const DONE_PREF = "projarc.pinnedOrder.done";
  if (Services.prefs.getBoolPref(DONE_PREF, false)) {
    return;
  }
  const win = Services.wm.getMostRecentWindow("navigator:browser");
  if (!win) {
    return;
  }
  const { gBrowser, gZenWorkspaces } = win;
  let arcOrder;
  try {
    arcOrder = await IOUtils.readJSON(PathUtils.join(PathUtils.profileDir, "chrome", "resources", "arc-order.json"));
  } catch (e) {
    console.error("proj_arc pinned-order-arc: no arc-order.json", e);
    return;
  }

  await win.delayedStartupPromise;
  await gZenWorkspaces.promiseInitialized;
  await win.SessionStore.promiseAllWindowsRestored;

  // Zen keeps placing folders/tabs for a while after "restored". Moves made before that get
  // undone, so wait until the sidebar has had no structural changes for 4s (max 60s).
  const anySpace = gZenWorkspaces.getWorkspaces()[0];
  const root = gZenWorkspaces.workspaceElement(anySpace?.uuid)?.parentElement || win.document.documentElement;
  await new Promise(resolve => {
    let quiet;
    const finish = () => {
      observer.disconnect();
      win.clearTimeout(quiet);
      win.clearTimeout(cap);
      resolve();
    };
    const observer = new win.MutationObserver(() => {
      win.clearTimeout(quiet);
      quiet = win.setTimeout(finish, 4000);
    });
    observer.observe(root, { childList: true, subtree: true });
    quiet = win.setTimeout(finish, 4000);
    const cap = win.setTimeout(finish, 60000);
  });

  const isItem = el =>
    (gBrowser.isTab(el) && !el.hasAttribute("zen-empty-tab") && !el.hasAttribute("zen-glance-tab")) ||
    el.isZenFolder;

  function tabUrls(tab) {
    const urls = [];
    const initial = tab._zenPinnedInitialState?.entry?.url;
    if (initial) {
      urls.push(initial);
    }
    const current = tab.linkedBrowser?.currentURI?.spec;
    if (current && current !== initial) {
      urls.push(current);
    }
    return urls;
  }

  let moves = 0;

  // Put the item elements of `getItems()` into `desired` order using only moveTabBefore.
  function applyOrder(getItems, desired) {
    for (let i = 0; i < desired.length; i++) {
      const items = getItems();
      const target = i === 0 ? items[0] : items[items.indexOf(desired[i - 1]) + 1];
      if (target && target !== desired[i]) {
        gBrowser.moveTabBefore(desired[i], target);
        moves++;
      }
    }
  }

  function sortContainer(getItems, arcTree) {
    const items = getItems();
    // Arc position for each key; duplicates (same URL twice) are used up in order.
    const slots = new Map();
    arcTree.forEach((node, idx) => {
      const key = node.f !== undefined ? "F:" + node.f : "U:" + node.u;
      if (!slots.has(key)) {
        slots.set(key, []);
      }
      slots.get(key).push(idx);
    });
    // Tabs Arc kept inside a folder that the import dropped: place them where that folder was.
    const inFolder = new Map();
    arcTree.forEach((node, idx) => {
      (node.c || []).forEach((child, j) => {
        if (child.u !== undefined && !inFolder.has("U:" + child.u)) {
          inFolder.set("U:" + child.u, idx + 0.5 + j / 1000);
        }
      });
    });
    const known = [];
    const unknown = [];
    for (const el of items) {
      let pos;
      const keys = el.isZenFolder ? ["F:" + el.label] : tabUrls(el).map(u => "U:" + u);
      for (const key of keys) {
        if (slots.get(key)?.length) {
          pos = slots.get(key).shift();
          break;
        }
      }
      if (pos === undefined && !el.isZenFolder) {
        pos = keys.map(k => inFolder.get(k)).find(p => p !== undefined);
      }
      (pos === undefined ? unknown : known).push({ el, pos });
    }
    known.sort((a, b) => a.pos - b.pos);
    const desired = [...known, ...unknown].map(x => x.el);
    applyOrder(getItems, desired);

    // Recurse into folders that Arc also has.
    for (const { el, pos } of known) {
      if (el.isZenFolder && Number.isInteger(pos) && arcTree[pos]?.c) {
        sortContainer(() => el.allItems.filter(isItem), arcTree[pos].c);
      }
    }
  }

  const log = [];
  try {
    for (const space of gZenWorkspaces.getWorkspaces()) {
      const arcTree = arcOrder[space.name];
      const container = gZenWorkspaces.workspaceElement(space.uuid)?.pinnedTabsContainer;
      if (!arcTree || !container) {
        continue;
      }
      const before = moves;
      sortContainer(() => [...container.children].filter(isItem), arcTree);
      log.push(`${space.name}: ${moves - before} moves`);
    }
    Services.prefs.setBoolPref(DONE_PREF, true);
    console.log("proj_arc pinned-order-arc:", log);
  } catch (e) {
    console.error("proj_arc pinned-order-arc failed", e);
  }
})();

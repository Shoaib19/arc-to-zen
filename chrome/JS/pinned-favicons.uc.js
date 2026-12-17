// ==UserScript==
// @name           Icons for pinned + essential tabs
// @description    Unloaded pinned/essential tabs imported from Arc have no icon. Fill them from Arc's icons, else Zen's favicon DB, else the site's /favicon.ico (fetched once, cached).
// ==/UserScript==

(async function () {
  const RES = PathUtils.join(PathUtils.profileDir, "chrome", "resources");
  const ARC_MAP = PathUtils.join(RES, "arc-favicons.json");
  const FETCH_CACHE = PathUtils.join(RES, "fetched-favicons.json"); // {url: dataURI | ""}
  const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");

  await window.delayedStartupPromise;
  await window.gZenWorkspaces?.promiseInitialized;
  await SessionStore.promiseAllWindowsRestored;

  const readJSON = async p => {
    try {
      return await IOUtils.readJSON(p);
    } catch {
      return {};
    }
  };
  const arcMap = await readJSON(ARC_MAP);
  const fetched = await readJSON(FETCH_CACHE);

  function tabUrl(tab) {
    try {
      const spec = tab.linkedBrowser?.currentURI?.spec;
      if (spec && spec.startsWith("http")) {
        return spec;
      }
      const st = JSON.parse(SessionStore.getTabState(tab));
      return st.entries?.[Math.max(0, (st.index || 1) - 1)]?.url || null;
    } catch {
      return null;
    }
  }

  function apply(tab, dataURI) {
    if (!dataURI || tab.getAttribute("image") || tab.zenStaticIcon) {
      return;
    }
    gBrowser.setIcon(tab, dataURI);
    if (tab._zenPinnedInitialState && !tab._zenPinnedInitialState.image) {
      // So Zen's "reset pinned tab" keeps the icon.
      tab._zenPinnedInitialState.image = dataURI;
    }
  }

  async function fromPlaces(url) {
    try {
      const fav = await PlacesUtils.favicons.getFaviconForPage(Services.io.newURI(url));
      return fav?.dataURI?.spec || null;
    } catch {
      return null;
    }
  }

  async function fromSite(url) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(new URL("/favicon.ico", url).href, {
        credentials: "omit",
        signal: ctrl.signal,
      });
      const type = res.headers.get("content-type") || "";
      if (!res.ok || !type.startsWith("image/")) {
        return "";
      }
      const buf = new Uint8Array(await res.arrayBuffer());
      if (!buf.length || buf.length > 200000) {
        return "";
      }
      let bin = "";
      for (const b of buf) {
        bin += String.fromCharCode(b);
      }
      return `data:${type.split(";")[0]};base64,${btoa(bin)}`;
    } catch {
      return "";
    } finally {
      clearTimeout(timer);
    }
  }

  // gBrowser.tabs only holds the current space; Zen keeps every space's tabs in allStoredTabs.
  const allTabs = gZenWorkspaces?.allStoredTabs ?? [...document.querySelectorAll("tab.tabbrowser-tab")];
  const missing = [];
  for (const tab of allTabs) {
    if (!(tab.pinned || tab.hasAttribute("zen-essential")) || tab.hasAttribute("zen-empty-tab")) {
      continue;
    }
    if (tab.getAttribute("image") || tab.zenStaticIcon) {
      continue;
    }
    const url = tabUrl(tab);
    if (!url) {
      continue;
    }
    const icon = arcMap[url] || fetched[url] || (await fromPlaces(url));
    if (icon) {
      apply(tab, icon);
    } else if (!(url in fetched) && url.startsWith("http")) {
      missing.push([tab, url]);
    }
  }

  // Site fallback: 4 at a time, results cached so each URL is tried once.
  let changed = false;
  for (let i = 0; i < missing.length; i += 4) {
    await Promise.all(
      missing.slice(i, i + 4).map(async ([tab, url]) => {
        const icon = await fromSite(url);
        fetched[url] = icon;
        changed = true;
        apply(tab, icon);
      })
    );
  }
  if (changed) {
    try {
      await IOUtils.writeJSON(FETCH_CACHE, fetched);
    } catch (e) {
      console.error("proj_arc pinned-favicons: cache write failed", e);
    }
  }
})();

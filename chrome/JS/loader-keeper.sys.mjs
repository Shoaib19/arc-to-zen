// ==UserScript==
// @name           Keep script loader installed across Zen updates
// @description    Zen updates replace Zen.app and drop the 2 fx-autoconfig files (and the chosen app icon). Zen may write its own bundle (macOS blocks other background jobs), so restore them from inside Zen.
// ==/UserScript==

// Background module: loaded once, not tied to any window (a window-scoped shutdown blocker hangs quit).
import { setInterval, setTimeout } from "resource://gre/modules/Timer.sys.mjs";
import { AsyncShutdown } from "resource://gre/modules/AsyncShutdown.sys.mjs";

const CHROME_RES = PathUtils.join(PathUtils.profileDir, "chrome", "resources");
const GRE = Services.dirsvc.get("GreD", Ci.nsIFile).path; // Zen.app/Contents/Resources
const APP = PathUtils.parent(PathUtils.parent(GRE)); // Zen.app
// [source in profile chrome/resources, destination inside Zen.app/Contents/Resources, optional]
const FILES = [
  [["loader", "config.js"], ["config.js"]],
  [["loader", "config-prefs.js"], ["defaults", "pref", "config-prefs.js"]],
];
// App icon picked in Tools > App Icon (app-icon-picker.uc.js); "zen" = Zen's original.
const iconFile = () => [
  ["icons", Services.prefs.getStringPref("projarc.appIcon", "arc") + ".icns"],
  ["firefox.icns"],
  true,
];

const sameBytes = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

async function ensure() {
  try {
    for (const [srcParts, destParts, optional] of [...FILES, iconFile()]) {
      const src = PathUtils.join(CHROME_RES, ...srcParts);
      if (optional && !(await IOUtils.exists(src))) {
        continue;
      }
      const dest = PathUtils.join(GRE, ...destParts);
      const want = await IOUtils.read(src);
      let have = null;
      try {
        have = await IOUtils.read(dest);
      } catch {}
      if (!have || !sameBytes(have, want)) {
        await IOUtils.makeDirectory(PathUtils.parent(dest), { createAncestors: true });
        await IOUtils.write(dest, want);
        console.log("proj_arc loader-keeper: restored", dest);
        if (dest.endsWith(".icns")) {
          // Bumping the bundle's date makes Finder/Dock pick up the new icon.
          await IOUtils.setModificationTime(APP).catch(() => {});
        }
      }
    }
  } catch (e) {
    console.error("proj_arc loader-keeper failed", e);
  }
}

ensure();
// Zen can swap in an updated bundle while running: re-check every 10 minutes and when quitting.
setInterval(ensure, 10 * 60 * 1000);
// Never hold up quitting for more than 3s, whatever happens.
AsyncShutdown.appShutdownConfirmed.addBlocker("proj_arc loader-keeper", () =>
  Promise.race([ensure(), new Promise(resolve => setTimeout(resolve, 3000))])
);

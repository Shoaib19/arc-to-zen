// ==UserScript==
// @name           App icon picker
// @description    Tools > App Icon: switch Zen's Dock icon between Zen, Arc and the fun proj_arc icons. Changes live, no restart.
// ==/UserScript==

// Icons live in <profile>/chrome/resources/icons/<id>.icns (+ <id>.png preview), copied from the
// repo's icons/ folder by install.sh. Icons that aren't there (e.g. the Arc-logo ones when Arc.app
// isn't installed) are left out of the menu. The choice is the pref projarc.appIcon;
// loader-keeper.sys.mjs keeps Zen.app's icon file in sync with it (also after Zen updates).
(function () {
  const PREF = "projarc.appIcon";
  const DEFAULT = "arc";
  const ICONS = [
    ["zen", "Zen (original)"],
    ["arc", "Arc (classic)"],
    null,
    ["googly-arc", "Googly Arc"],
    ["party-arc", "Party Arc"],
    ["sleepy-zen", "Sleepy Zen"],
    ["peeking-zen", "Peeking Zen"],
    null,
    ["lightsaber-arc", "Lightsaber Arc (Star Wars)"],
    ["matrix-zen", "Matrix Zen"],
    ["one-ring-zen", "One Ring Zen (LOTR)"],
    ["pac-zen", "Pac-Zen"],
    ["squid-zen", "Squid Zen (Squid Game)"],
  ];
  const DIR = PathUtils.join(PathUtils.profileDir, "chrome", "resources", "icons");
  const GRE = Services.dirsvc.get("GreD", Ci.nsIFile).path; // Zen.app/Contents/Resources
  const APP = PathUtils.parent(PathUtils.parent(GRE)); // Zen.app
  const LSREGISTER =
    "/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister";

  const icnsPath = id => PathUtils.join(DIR, id + ".icns");
  const available = new Set();
  const current = () => {
    const id = Services.prefs.getStringPref(PREF, DEFAULT);
    return available.size && !available.has(id) ? "zen" : id;
  };

  // Live Dock icon: [NSApp setApplicationIconImage:[[NSImage alloc] initWithContentsOfFile:path]].
  // Each objc_msgSend shape is declared separately with fixed arguments (required on Apple Silicon).
  let objc = null;
  function setDockIcon(path) {
    try {
      if (!objc) {
        const { ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs");
        const lib = ctypes.open("/usr/lib/libobjc.A.dylib");
        const id = ctypes.voidptr_t;
        objc = {
          cls: lib.declare("objc_getClass", ctypes.default_abi, id, ctypes.char.ptr),
          sel: lib.declare("sel_registerName", ctypes.default_abi, id, ctypes.char.ptr),
          send: lib.declare("objc_msgSend", ctypes.default_abi, id, id, id),
          sendObj: lib.declare("objc_msgSend", ctypes.default_abi, id, id, id, id),
          sendStr: lib.declare("objc_msgSend", ctypes.default_abi, id, id, id, ctypes.char.ptr),
        };
      }
      const { cls, sel, send, sendObj, sendStr } = objc;
      const app = send(cls("NSApplication"), sel("sharedApplication"));
      const str = sendStr(cls("NSString"), sel("stringWithUTF8String:"), path);
      const img = sendObj(send(cls("NSImage"), sel("alloc")), sel("initWithContentsOfFile:"), str);
      if (app.isNull() || img.isNull()) {
        return false;
      }
      sendObj(app, sel("setApplicationIconImage:"), img);
      send(img, sel("release"));
      return true;
    } catch (e) {
      console.error("proj_arc app-icon-picker: live Dock icon failed", e);
      return false;
    }
  }

  // Zen.app's own icon (Finder, Launchpad, Dock while Zen is closed).
  async function setBundleIcon(path) {
    await IOUtils.copy(path, PathUtils.join(GRE, "firefox.icns"));
    await IOUtils.setModificationTime(APP).catch(() => {});
    try {
      const file = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
      file.initWithPath(LSREGISTER);
      const proc = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
      proc.init(file);
      proc.runAsync(["-f", APP], 2);
    } catch (e) {
      console.warn("proj_arc app-icon-picker: lsregister failed", e);
    }
  }

  async function choose(id) {
    const path = icnsPath(id);
    if (!(await IOUtils.exists(path))) {
      console.error("proj_arc app-icon-picker: missing", path);
      return;
    }
    Services.prefs.setStringPref(PREF, id);
    setDockIcon(path);
    try {
      await setBundleIcon(path);
    } catch (e) {
      console.error("proj_arc app-icon-picker: could not update Zen.app icon", e);
    }
  }

  function buildMenu() {
    const tools = document.getElementById("menu_ToolsPopup");
    if (!tools || !available.size || document.getElementById("projarc-app-icon-menu")) {
      return;
    }
    const menu = document.createXULElement("menu");
    menu.id = "projarc-app-icon-menu";
    menu.setAttribute("label", "App Icon");
    const popup = document.createXULElement("menupopup");
    const shown = ICONS.filter(entry => !entry || available.has(entry[0]));
    for (const [i, entry] of shown.entries()) {
      if (!entry) {
        if (shown[i - 1] && shown[i + 1]) {
          popup.appendChild(document.createXULElement("menuseparator"));
        }
        continue;
      }
      const [id, label] = entry;
      const item = document.createXULElement("menuitem");
      item.setAttribute("type", "radio");
      item.setAttribute("name", "projarc-app-icon");
      item.setAttribute("label", label);
      item.setAttribute("class", "menuitem-iconic");
      item.setAttribute("image", PathUtils.toFileURI(PathUtils.join(DIR, id + ".png")));
      item.dataset.iconId = id;
      item.addEventListener("command", () => choose(id));
      popup.appendChild(item);
    }
    popup.addEventListener("popupshowing", () => {
      // Radio items: touching "checked" on one clears the others, so clear all, then set the match.
      const cur = current();
      const items = [...popup.querySelectorAll("menuitem")];
      items.forEach(item => item.removeAttribute("checked"));
      items.find(item => item.dataset.iconId === cur)?.setAttribute("checked", "true");
    });
    menu.appendChild(popup);
    tools.appendChild(document.createXULElement("menuseparator"));
    tools.appendChild(menu);
  }

  (async () => {
    for (const entry of ICONS) {
      if (entry && (await IOUtils.exists(icnsPath(entry[0])))) {
        available.add(entry[0]);
      }
    }
    buildMenu();
    // macOS can show a stale cached icon after a switch + restart; set the chosen one explicitly.
    // Nothing to do while the pref is unset and the Arc icon isn't installed (Zen keeps its own).
    const id = Services.prefs.getStringPref(PREF, DEFAULT);
    if (available.has(id)) {
      setDockIcon(icnsPath(id));
    }
  })().catch(e => console.error("proj_arc app-icon-picker failed", e));
  window.__projArcAppIcon = { choose, setDockIcon, current }; // for testing
})();

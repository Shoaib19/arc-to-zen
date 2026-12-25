# Arc → Zen

**Make [Zen Browser](https://zen-browser.app) feel like Arc.**

Arc is shutting down on December 22, 2026. If you're an Arc user who doesn't want Dia, Zen is the
closest thing left: vertical tabs, spaces, pinned tabs, Favorites. But a lot of small Arc habits
don't work the same way. This repo is a set of small tweaks that bring those habits back, so your
muscle memory keeps working.

It isn't a fork. It's prefs, CSS and a few small scripts loaded into your normal Zen, and you can
remove all of it with one command.

> Tested on macOS (Apple Silicon) with Zen 1.25b (Firefox 159). macOS only for now.

## What you get

| Arc habit | What this does in Zen |
|---|---|
| **Ctrl+Tab** goes to your last-used tab | Ctrl+Tab switches by recent use, not sidebar order. Hold Ctrl and the tray shows your recent tabs, including sleeping ones. |
| **Arrow keys** in the Ctrl+Tab tray | ← ↑ go back, → ↓ go forward (Tab / Shift+Tab still work). |
| **Cmd+W** on a pinned tab | Closes it but keeps it pinned (reset to its pinned URL), jumps to your most recent open tab, and keeps it out of the Ctrl+Tab tray until you open it again. Nothing open? You get Zen's blank screen, like Arc. |
| Closing a **Favorite** | Goes back to the most recent tab in the space you're in (Zen used to jump somewhere random). |
| **Archive** | Tabs you haven't looked at for 1 hour are unloaded to save memory; unpinned tabs idle for 12 hours are closed. Both times can be changed. |
| **Cmd+click** a link | Opens it in a background tab; you stay on the page you're reading. |
| **Cmd+D** pins a tab | Same as Arc (Cmd+Shift+D bookmarks). |
| **Yellow frame on localhost** | Local dev pages (`localhost`, `127.0.0.1`, …) get Arc's yellow border. |
| **Pinned tab order + icons** after importing from Arc | Optional one-time fix: puts your pinned tabs and folders back in Arc's order and uses Arc's favicons. |
| **Little Arc** size | Links opened from other apps pop up in a smaller window (1000×650). |
| **The icon** | Tools → App Icon: switch Zen's Dock icon live, no restart. Pick Arc's icon or one of the fun ones below. |

### App icons

Pick one any time in the menu bar under **Tools → App Icon**. Your choice is kept after Zen updates.

![App icons](docs/icons.png)

If Arc is installed, you also get **Arc (classic)**, **Googly Arc** and **Party Arc**. They're built on
your Mac from your own copy of Arc.app, because Arc's logo isn't ours to share. If Arc.app is
installed, Zen starts with Arc's icon; choose **Zen (original)** to go back.

## Install

1. Install [Zen](https://zen-browser.app). Optional: import your Arc data in Zen's first-run
   setup (or Settings → Import).
2. Get this repo (put it somewhere permanent, the installer links to it):
   ```sh
   git clone https://github.com/Shoaib19/arc-to-zen.git ~/arc-to-zen
   cd ~/arc-to-zen
   ```
3. **Quit Zen** (Cmd+Q), then run:
   ```sh
   ./install.sh
   ```
4. Start Zen.

The installer finds your Zen profile on its own. To use a different one, run
`ZEN_PROFILE=/path/to/profile ./install.sh`.

If macOS asks whether Terminal may "update or delete other applications", allow it. The installer
puts 2 small loader files inside Zen.app (see [How it works](#how-it-works)).

### Optional: restore Arc's pinned order and favicons

Zen's Arc import mixes up the order of pinned tabs and loses some icons. If Arc's data is still on
your Mac, run this **after** importing into Zen:

```sh
pip3 install --user lz4          # needed by build_favicons.py
python3 tools/build_arc_order.py data/arc-order.json
python3 tools/build_favicons.py  data/arc-favicons.json
# quit Zen, then
./install.sh
```

The reorder runs once. Your Arc data stays on your machine; `data/` is git-ignored.

## Settings

Change these in `about:config`. No restart is needed unless noted.

| Pref | Default | What it does |
|---|---|---|
| `projarc.archive.unloadMinutes` | `60` | Unload tabs not viewed for this long. `0` = off. |
| `projarc.archive.closeHours` | `12` | Close **unpinned** tabs not viewed for this long. `0` = off. Closed tabs stay in History. |
| `projarc.ctrlTab.closeAllOnce` | `false` | Set `true` and restart for a fresh start: every pinned tab and Favorite gets "closed" (unloaded, still pinned) so the Ctrl+Tab tray starts empty. Turns itself off again. |
| `projarc.appIcon` | `arc` | Current app icon (easier to change via Tools → App Icon). |
| `projarc.littleWindow.width` / `.height` | `1000` / `650` | Size of the popup for links from other apps. Applied once. To re-apply, set `projarc.littleWindow.sizeApplied` to `false` and restart. Or just drag the window edge: Zen remembers it. |

The archive never touches the tab you're on, tabs playing sound or using camera/mic/screen
sharing, or pages that would ask "Leave page?".

## How it works

- `user.js`: a few Zen/Firefox prefs (linked into your profile).
- `customKeys.json`: Cmd+D = pin tab.
- `chrome/userContent.css`, `chrome/userChrome.css`: the localhost frame and a sidebar tweak.
- `chrome/JS/*.uc.js`: small scripts, loaded by
  [fx-autoconfig](https://github.com/MrOtherGuy/fx-autoconfig) (included in `vendor/`, unmodified).
  Each file starts with a comment saying what it does.

fx-autoconfig needs 2 files inside `Zen.app/Contents/Resources`. **Zen updates wipe them**, so
`chrome/JS/loader-keeper.sys.mjs` puts them back from inside Zen (it also keeps your chosen app
icon). If Zen updates while it's closed, a small LaunchAgent shows a notification asking you to run
`./install.sh` once.

**Good to know:** these scripts run with full browser privileges, like any userChrome.js setup.
Only install scripts you've read. Everything here is small and commented. Changing files inside
Zen.app also means the app's code signature no longer matches; macOS runs it fine, and the next Zen
update replaces the app anyway.

## Uninstall

```sh
./install.sh --uninstall
```

This removes the loader, scripts, icons and the LaunchAgent, and puts Zen's own icon back. Prefs,
shortcuts and CSS stay. To remove those too, delete `user.js`, `customKeys.json` and the
`chrome/*.css` links from your Zen profile folder (`about:support` → Profile Folder).

## Known limitations

- **Netflix, Disney+, Prime Video don't play in Zen** (error F7121-1331 or being logged out). Zen has
  no Widevine DRM license. That's not something a tweak can fix, so use Safari or Chrome for those.
- **Ctrl+Arrow keys** in the tray: macOS uses Ctrl+←/→/↑/↓ for Mission Control by default. Turn
  those off in System Settings → Keyboard → Keyboard Shortcuts → Mission Control, or use Tab /
  Shift+Tab.
- The Ctrl+Tab tray lists tabs from the current space plus Favorites (as in Arc).
- Swiping between spaces over the empty part of the sidebar is experimental.
- Zen changes fast; a Zen update can break a script. Issues and PRs welcome.

## For developers

`tools/sandbox/` runs a headless copy of your Zen profile (no cookies, logins, extensions or
network) and drives it over Marionette, so you can test scripts without touching your real browser:

```sh
tools/sandbox/testzen.sh start
python3 tools/sandbox/mn.py some-test.js     # runs privileged JS in the sandbox, prints the result
tools/sandbox/testzen.sh stop
```

The icon artwork is generated by the scripts in `icons/src/` (Python + Pillow).

## Credits

- [fx-autoconfig](https://github.com/MrOtherGuy/fx-autoconfig) by MrOtherGuy (MPL-2.0)
- [Zen Browser](https://github.com/zen-browser/desktop) and its contributors. The Zen-based icons are fan art built on the Zen logo.
- Arc by The Browser Company, for the ideas.

Not affiliated with The Browser Company, Zen, or any of the films and games the icons nod to.
Those names and trademarks belong to their owners; the icons are hand-made parodies for fun.

## License

[MIT](LICENSE). Use it, change it, share it. `vendor/fx-autoconfig` keeps its own MPL-2.0 license.

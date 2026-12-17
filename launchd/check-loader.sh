#!/bin/zsh
# Notifier only. If a Zen update removed the script loader (happens when Zen updates while closed),
# show a macOS notification once per Zen version. It does not modify Zen.app: macOS App Management
# blocks background jobs from doing that. While Zen runs, chrome/JS/loader-keeper.sys.mjs restores it.
# install.sh copies this file to ~/Library/Application Support/proj_arc (launchd can't read ~/Desktop)
# and fills in __REPO__ with the repo folder.
RES="/Applications/Zen.app/Contents/Resources"
STATE="${0:A:h}"
[[ -f "$RES/application.ini" ]] || exit 0
[[ -f "$RES/config.js" && -f "$RES/defaults/pref/config-prefs.js" ]] && exit 0
VER=$(grep '^Version=' "$RES/application.ini" | cut -d= -f2)
MARK="$STATE/notified-$VER"
[[ -f "$MARK" ]] && exit 0
sleep 30 # updater may still be writing; loader-keeper may fix it first
[[ -f "$RES/config.js" && -f "$RES/defaults/pref/config-prefs.js" ]] && exit 0
touch "$MARK"
osascript -e 'display notification "Zen updated and your Arc tweaks are off. Quit Zen, then run ./install.sh in __REPO__" with title "proj_arc"'
